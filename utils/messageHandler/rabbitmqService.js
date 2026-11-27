const amqp = require("amqplib");

async function sendMessage() {
    const connection = await amqp.connect(
        "amqp://localhost"
    );

    const channel = await connection.createChannel();

    const queue = "order_queue";

    await channel.assertQueue(queue, {
        durable: true
    });

    const order = {
        orderId: 101,
        medicine: "Paracetamol",
        quantity: 5,
        price: 100
    };

    channel.sendToQueue(
        queue,
        Buffer.from(JSON.stringify(order)),
        { persistent: true }
    );

    console.log("Order sent:", order);

    setTimeout(() => connection.close(), 500);
}

sendMessage();