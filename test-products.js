fetch('http://localhost:3001/api/products?limit=5&category=ropa')
    .then(r => r.json())
    .then(d => {
        console.log(JSON.stringify(d.products.map(p => ({ title: p.title, images: p.images })), null, 2));
    })
    .catch(console.error);
