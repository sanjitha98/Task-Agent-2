"use client";

import { useEffect, useState, useRef } from "react";
import axios from "axios";
import { useSocket } from "./context/SocketContext";

export default function Home() {
  const [tasks, setTasks] = useState([]);
  const [message, setMessage] = useState("");
  const [chat, setChat] = useState([]);
  const socket = useSocket();
  const chatEndRef = useRef(null);

  // Scroll chat to bottom
  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [chat]);

  // Fetch all tasks
  const fetchTasks = async () => {
    try {
      const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/api/tasks`);
      setTasks(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  // Send message
  const sendMessage = async () => {
    if (!message.trim()) return;
    try {
      // Push user message immediately
      setChat((prev) => [...prev, { role: "user", reply: message }]);

      const res = await axios.post(
        `${process.env.NEXT_PUBLIC_API_URL}/api/chat`,
        { message }
      );

      // Push AI reply
      setChat((prev) => [
        ...prev,
        { role: "ai", reply: res.data.reply, task: res.data.task },
      ]);
      setMessage("");

      if (res.data.task || res.data.tasks) {
        fetchTasks();
      }
    } catch (err) {
      const errorMsg = err.response?.data || err.message || "Unknown error";
      console.log("⚠️ Chat request failed:", errorMsg);
    }
  };

  useEffect(() => {
    fetchTasks();

    if (socket) {
      socket.on("tasks:created", (task) => {
        setTasks((prev) => [task, ...prev]);
        setChat((prev) => [...prev, { role: "ai", reply: `✅ Created task "${task.title}"` }]);
      });

      socket.on("tasks:updated", (task) => {
        setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
        setChat((prev) => [...prev, { role: "ai", reply: `✏️ Updated task "${task.title}"` }]);
      });

      socket.on("tasks:deleted", ({ id }) => {
        setTasks((prev) => prev.filter((t) => t.id !== id));
        setChat((prev) => [...prev, { role: "ai", reply: `🗑️ Deleted task with ID ${id}` }]);
      });
    }

    return () => {
      socket?.off("tasks:created");
      socket?.off("tasks:updated");
      socket?.off("tasks:deleted");
    };
  }, [socket]);

  return (
    <div className="min-h-screen bg-gray-100 p-4 md:p-8 font-sans">
      <h1 className="text-3xl md:text-4xl font-bold mb-8 text-gray-800 text-center">
        Chat Box
      </h1>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Task List */}
        <div className="bg-white rounded-2xl shadow-md p-6 flex flex-col">
          <h2 className="text-xl font-semibold mb-4 text-gray-700">Tasks</h2>
          <ul className="space-y-4 overflow-y-auto max-h-[480px] pr-2">
            {tasks.length === 0 && (
              <li className="text-gray-400 py-4 text-center">No tasks found</li>
            )}
            {tasks.map((task) => (
              <li
                key={task.id}
                className="p-4 border border-gray-200 rounded-xl hover:shadow-md transition bg-gray-50"
              >
                <div className="flex justify-between items-center">
                  <span className="font-medium text-gray-800">{task.title}</span>
                  <span
                    className={`text-xs px-3 py-1 rounded-full font-medium ${
                      task.status === "pending"
                        ? "bg-yellow-100 text-yellow-700"
                        : "bg-green-100 text-green-700"
                    }`}
                  >
                    {task.status}
                  </span>
                </div>
                {task.due_date && (
                  <div className="text-sm text-gray-500 mt-1">
                    📅 {new Date(task.due_date).toLocaleString()}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>

        {/* Chatbox */}
        <div className="bg-white rounded-2xl shadow-md p-6 flex flex-col">
          <h2 className="text-xl font-semibold mb-4 text-gray-700">Chat</h2>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto mb-4 p-4 space-y-4 bg-gray-50 rounded-xl max-h-[480px]">
            {chat.length === 0 && (
              <p className="text-gray-400 text-center">No messages yet</p>
            )}
            {chat.map((c, idx) => (
              <div
                key={idx}
                className={`flex ${
                  c.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[75%] px-4 py-3 rounded-2xl shadow text-sm leading-relaxed whitespace-pre-line ${
                    c.role === "user"
                      ? "bg-blue-500 text-white rounded-br-none"
                      : "bg-gray-200 text-gray-800 rounded-bl-none"
                  }`}
                >
                  {c.reply}
                  {c.task && (
                    <div className="text-xs mt-1 text-gray-600">
                      ↳ Task: {c.task.title}
                    </div>
                  )}
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* Input */}
          <div className="flex items-center gap-3">
            <input
              type="text"
              className="flex-1 border border-gray-300 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-blue-400 text-sm"
              placeholder="Type a message..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendMessage()}
            />
            <button
              className="bg-blue-500 hover:bg-blue-600 text-white font-semibold px-5 py-2 rounded-lg shadow transition"
              onClick={sendMessage}
            >
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

