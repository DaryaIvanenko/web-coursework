const mongoose = require('mongoose');

const connectMongo = async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error('Не задана переменная окружения MONGO_URI (см. .env)');
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  console.log('✅ MongoDB подключена:', mongoose.connection.name);
};

module.exports = { connectMongo };
