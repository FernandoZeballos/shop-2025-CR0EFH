const fetch = require('node-fetch');

const run = async () => {
    try {
        const res = await fetch('http://localhost:3001/api/auth/users/admin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fullName: 'Test', email: 'test12345678@correo.com', password: 'Password123', roles: ['user'] })
        });
        const data = await res.json();
        console.log("Status:", res.status);
        console.log("Body:", data);
    } catch (e) {
        console.error(e);
    }
};
run();
