// check if user is exists in tempory table or not
function checkUserExists(userId){
     return new Promise((resolve, reject) => {
        // Simulate a database check with a timeout
        setTimeout(() => {
            // For demonstration, let's assume users with even userId exist
            const exists = userId % 2 === 0;
            resolve(exists);
        }, 1000);
     });
 }

function createUserInTempTable(userId){
        
 }
 
 async function handleMessage(messageObj){
     try{
        let userId = messageObj.userId;
        let userObject = await checkUserExists(userId);
        if(Object.keys(userObject).length === 0){
            await createUserInTempTable(userId);
        }
     }catch(err){
        console.error("Error occurred while handling message:", err);
     }
 }