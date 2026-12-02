const { connectRabbitMQ } = require("./rabbitmq");

 export async function receiveData(
  queueName,
  processCallback = async () => {},
  ack = () => {
    return false;
  },
) {
  const channel = await connectRabbitMQ();

  await channel.assertQueue(queueName, {
    durable: true,
  });

  channel.prefetch(1);

  await channel.consume(
    queueName,
    async (message) => {
      if (!message) return;

      try {
        const data = JSON.parse(message.content.toString());

        console.log("Received:", data);

        // Your business logic
        await processCallback(data);

        // Successfully processed
        const shouldAck = ack(message);
        if (shouldAck) {
          channel.ack(message);
          console.log("Message acknowledged");
        }
      } catch (error) {
        console.error(error);

        channel.nack(message, false, false);
      }
    },
    {
      noAck: false,
    },
  );
}



//receiveData("order_queue").catch(console.error);
