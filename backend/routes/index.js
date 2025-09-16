const express = require('express');
const router = express.Router();
const taskController = require('../controllers/taskController');
const chatController = require('../controllers/chatController');

router.get('/tasks', taskController.list);
router.get('/tasks/:id', taskController.get);
router.post('/tasks', taskController.create);
router.put('/tasks/:id', taskController.update);
router.delete('/tasks/:id', taskController.remove);
router.get('/tasks-filter', taskController.filter);

// Chat route (post message -> agent)
router.post('/chat', chatController.chat);

module.exports = router;
