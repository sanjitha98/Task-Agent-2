require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const { sequelize } = require("./models/index");
const initSockets = require('./sockets');
const routes = require('./routes/index');

const app = express();
const server = http.createServer(app);

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// API routes
app.use('/api', routes);

// start socket.io
initSockets(server, app);

const PORT = process.env.PORT || 4000;
async function start(){
  try{
    await sequelize.authenticate();
    console.log('DB connected');
    await sequelize.sync(); // for dev; in prod use migrations
    server.listen(PORT, ()=> console.log(`Server running on ${PORT}`));
  }catch(err){
    console.error(err);
  }
}
start();
