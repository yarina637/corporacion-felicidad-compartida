const bcrypt = require('bcrypt');
const mysql = require('mysql2');

// Conexión a MySQL en la nube (con respaldo local para pruebas)
const db = mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'fundacion_luz_db',
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined
});

async function crear() {
    const passwordPlana = '123456';
    const hash = await bcrypt.hash(passwordPlana, 10);

    const sql = "INSERT INTO usuarios (nombre, email, password, rol) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE password = ?";
    
    db.query(sql, ['Administrador', 'admin@felicidadcompartida.org', hash, 'admin', hash], (err) => {
        if (err) {
            console.error('Error:', err);
        } else {
            console.log('✅ ¡Usuario administrador listo en la base de datos!');
            console.log('Correo: admin@felicidadcompartida.org');
            console.log('Contraseña: 123456');
        }
        db.end();
    });
}

crear();
