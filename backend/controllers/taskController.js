const { Task } = require('../models/index');
const chrono = require('chrono-node');
const { Op } = require('sequelize');

const emitUpdate = (req, extra) => {
    if (req.app?.get('io')) {
        req.app.get('io').emit('tasks:update', extra || {});
    }
};

module.exports = {
    // List all tasks
    async list(req, res) {
        const tasks = await Task.findAll({ order: [['createdAt', 'DESC']] });
        res.json(tasks);
    },

    // Get task by ID
    async get(req, res) {
        const id = req.params.id;
        const task = await Task.findByPk(id);
        if (!task) return res.status(404).json({ error: 'Not found' });
        res.json(task);
    },

    // Create new task
    async create(req, res) {
        const { title, description, due_date, priority } = req.body || {};

        if (!title) return res.status(400).json({ error: 'title required' });

        let parsedDate = null;
        if (due_date) {
            // Try chrono-node first
            const results = chrono.parse(due_date, new Date(), { forwardDate: true });
            if (results.length > 0) parsedDate = results[0].start.date();

            // Fallback to JS Date
            if (!parsedDate || isNaN(parsedDate.getTime())) {
                const d = new Date(due_date);
                if (!isNaN(d.getTime())) parsedDate = d;
            }
        }

        if (parsedDate) parsedDate = parsedDate.toISOString().slice(0, 19).replace('T', ' ');

        const t = await Task.create({
            title,
            description,
            due_date: parsedDate || null,
            priority,
        });

        req.app.get('io')?.emit('tasks:created', t);
        res.json(t);
    },

    // Update task
    async update(req, res) {
        const id = req.params.id;
        const task = await Task.findByPk(id);
        if (!task) return res.status(404).json({ error: 'not found' });

        const { due_date, ...rest } = req.body || {};
        const updatedData = { ...rest };

        if (due_date) {
            let parsedDate = null;

            // Try chrono-node first
            const results = chrono.parse(due_date, new Date(), { forwardDate: true });
            if (results.length > 0) parsedDate = results[0].start.date();

            // Fallback to JS Date
            if (!parsedDate || isNaN(parsedDate.getTime())) {
                const d = new Date(due_date);
                if (!isNaN(d.getTime())) parsedDate = d;
            }

            if (parsedDate && !isNaN(parsedDate.getTime())) {
                updatedData.due_date = parsedDate.toISOString().slice(0, 19).replace('T', ' ');
            }
        }

        if (Object.keys(updatedData).length === 0) {
            return res.status(400).json({ error: 'No valid fields to update' });
        }

        await task.update(updatedData);
        const updatedTask = await Task.findByPk(id);

        req.app.get('io')?.emit('tasks:updated', updatedTask);
        res.json(updatedTask);
    },

    // Delete task
    async remove(req, res) {
        const id = req.params.id;
        const task = await Task.findByPk(id);
        if (!task) return res.status(404).json({ error: 'not found' });

        await task.destroy();
        req.app.get('io')?.emit('tasks:deleted', { id });
        res.json({ success: true });
    },

    // Filter tasks
    async filter(req, res) {
        const { priority, status, due_before } = req.query;
        const where = {};

        if (priority) where.priority = priority;
        if (status) where.status = status;

        if (due_before) {
            let parsedDate = null;
            const results = chrono.parse(due_before, new Date(), { forwardDate: true });
            if (results.length > 0) parsedDate = results[0].start.date();

            if (!parsedDate || isNaN(parsedDate.getTime())) {
                const d = new Date(due_before);
                if (!isNaN(d.getTime())) parsedDate = d;
            }

            if (parsedDate) where.due_date = { [Op.lte]: parsedDate };
        }

        const tasks = await Task.findAll({ where, order: [['createdAt', 'DESC']] });
        res.json(tasks);
    },
};
