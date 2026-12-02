export const queues = [
    {
        name: "premessageController",
        qty: 1,
    },
    {
        name: "OrderController",
        qty: 1,
    },
    {
        name: "BillingController",
        qty: 1,
    },
];

export const steps = {
    step_1: {
        id: "0000000",
        message: `
🤖 Welcome to CHIKITSA Pharmacy
📍 Bhanjanagar | Home Delivery

Please choose an option:

1️⃣ Upload Prescription
2️⃣ Order Without Prescription (OTC Products)
3️⃣ Search Medicine Availability
4️⃣ Repeat Previous Order
5️⃣ Healthcare Products
6️⃣ Talk to Pharmacist
7️⃣ Track My Order
`,
        resMsg: ``,
    },

    step_2: {
        id: "1000000",
        message: `
     Please upload your doctor's prescription.
       (JPG, PNG or PDF)
     `,
        resMsg: ``,
    },


    step_3: {
        id: "2000000",
        message: `
        Please enter:

* Patient Name
* Age
* Mobile Number
* Delivery Address
        `,
        resMsg: `Thank you.Our registered pharmacist is reviewing your prescription.
Expected review time: 5–15 minutes.`,
    },


    step_4: {
        id: "3000000",
        message: `
Pharmacist reviews:
✔️ Prescription validity
✔️ Medicine availability
✔️ Quantity
✔️ Any clarification needed`,
        resMsg: ``
    },

    

};
