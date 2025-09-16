const axios = require('axios');
const { Task } = require('../models/index');
const { Op } = require('sequelize');
const chrono = require('chrono-node');

/**
 * callGemini: sends user message to Gemini AI and expects JSON response
 */
async function callGemini(rawText) {
  const model = process.env.GEMINI_MODEL || 'gemini-1.5-flash';
  const apiKey = process.env.GEMINI_API_KEY;

  const systemPrompt = `
You are a Task-agent parser. Output ONLY a single JSON object (no extra words, no markdown, no explanations).
Valid actions: ["create_task","update_task","delete_task","list_tasks","filter_tasks","reply"].

Example valid output:
{"action":"create_task","params":{"title":"Buy milk","priority":"high"}}

Now parse this user message strictly into JSON:
${rawText}
`;

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const response = await axios.post(
      url,
      {
        contents: [
          {
            role: "user",
            parts: [{ text: systemPrompt }]
          }
        ]
      },
      { headers: { 'Content-Type': 'application/json' } }
    );

    const resultText =
      response.data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      JSON.stringify({ action: 'reply', params: { text: "I couldn't understand." } });

    // ✅ Extract ONLY JSON from Gemini's text
    let parsed;
    try {
      const match = resultText.match(/\{[\s\S]*\}/);
      if (match) {
        parsed = JSON.parse(match[0]);
      } else {
        throw new Error("No JSON found");
      }
    } catch (e) {
      console.error("JSON parse failed. Raw Gemini output:", resultText);
      parsed = { action: 'reply', params: { text: " Couldn't parse Gemini's reply." } };
    }

    return parsed;
  } catch (err) {
    console.error('Gemini call error:', err.response?.data || err.message);
    return { action: 'reply', params: { text: "Sorry, I can't reach Gemini right now." } };
  }
}

module.exports = {
  async chat(req, res) {
    const { message } = req.body;
    if (!message) return res.status(400).json({ error: 'message required' });

    // Call Gemini to parse intent
    const parsed = await callGemini(message);

    try {
      switch (parsed.action) {
        case 'create_task': {
          const p = parsed.params || {};
          console.log("Gemini create_task params:", p);
          let dueDate = null;

          if (p.due_date) {
            const results = chrono.parse(p.due_date, new Date(), { forwardDate: true });
            if (results.length > 0) {
              dueDate = results[0].start.date();
            } else {
              const d = new Date(p.due_date);
              if (!isNaN(d.getTime())) dueDate = d;
            }
          }

          if (dueDate) dueDate = dueDate.toISOString().slice(0, 19).replace('T', ' ');

          const task = await Task.create({
            title: p.title,
            description: p.description || null,
            due_date: dueDate,
            priority: p.priority || null,
            status: p.status || "pending"
          });

          req.app.get("io")?.emit("tasks:created", task);
          return res.json({ message, reply: `Created task "${task.title}"`, task });
        }

        case 'update_task': {
          const p = parsed.params || {};
          console.log("Gemini update_task params:", p);
          let task = p.id
            ? await Task.findByPk(p.id)
            : await Task.findOne({ where: { title: p.title } });

          if (!task) return res.json({ message, reply: `Could not find the task to update.` });

          const updatedData = { ...p };

          if (p.due_date) {
            const results = chrono.parse(p.due_date, new Date(), { forwardDate: true });
            if (results.length > 0) {
              const parsedDate = results[0].start.date();
              updatedData.due_date = parsedDate.toISOString().slice(0, 19).replace('T', ' ');
            } else {
              const d = new Date(p.due_date);
              if (!isNaN(d.getTime())) {
                updatedData.due_date = d.toISOString().slice(0, 19).replace('T', ' ');
              } else {
                delete updatedData.due_date;
              }
            }
          }

          await task.update(updatedData);
          req.app.get('io')?.emit('tasks:updated', task);

          return res.json({ message, reply: `Updated task "${task.title}".`, task });
        }

        case 'delete_task': {
          const p = parsed.params || {};
          let task = p.id
            ? await Task.findByPk(p.id)
            : await Task.findOne({ where: { title: p.title } });
          if (!task) return res.json({ message, reply: `Could not find the task to delete.` });

          await task.destroy();
          req.app.get('io')?.emit('tasks:deleted', { id: task.id });
          return res.json({ message, reply: `Deleted task "${task.title}".` });
        }

        case 'list_tasks': {
          const tasks = await Task.findAll({ order: [['createdAt', 'DESC']] });
          return res.json({ message, reply: `Listed ${tasks.length} tasks.`, tasks });
        }

        case 'filter_tasks': {
          const p = parsed.params || {};
          const where = {};
          if (p.priority) where.priority = p.priority;
          if (p.status) where.status = p.status;
          if (p.due_before) where.due_date = { [Op.lte]: new Date(p.due_before) };
          const tasks = await Task.findAll({ where, order: [['createdAt', 'DESC']] });
          return res.json({ message, reply: `Found ${tasks.length} tasks.`, tasks });
        }

        case 'reply':
        default:
          return res.json({ message, reply: parsed.params?.text || parsed.reply || "I don't understand." });
      }
    } catch (err) {
      console.error(err);
      return res.status(500).json({ message, reply: 'Error executing action', error: err.message });
    }
  }
};

