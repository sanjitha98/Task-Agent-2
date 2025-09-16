module.exports = (sequelize, DataTypes) => {
  const Task = sequelize.define('Task', {
    title: { type: DataTypes.STRING, allowNull: false },
    description: { type: DataTypes.TEXT },
    status: { type: DataTypes.STRING, defaultValue: 'pending' }, // pending | done | cancelled
    due_date: { type: DataTypes.DATE, allowNull: true },
    priority: { type: DataTypes.STRING, defaultValue: 'normal' }, // low | normal | high
  }, {
    tableName: 'tasks',
    underscored: true
  });
  return Task;
};
