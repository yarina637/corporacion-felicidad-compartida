const bcrypt = require('bcrypt');
const mysql = require('mysql2');

const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'fundacion_luz_db'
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