const { connectRabbitMQ } = require("./rabbitmq");

export async function sendData(queueName, data) {
  const channel = await connectRabbitMQ();

  await channel.assertQueue(queueName, {
    durable: true,
  });

  channel.sendToQueue(queueName, Buffer.from(JSON.stringify(data)), {
    persistent: true,
  });

  console.log("Message submitted:", data);
}

// sendData("order_queue", {
//   orderId: 1001,
//   customerName: "Rahul",
//   mobile: "9999999999",
//   product: "Medicine",
//   quantity: 2,
// }).catch(console.error);
