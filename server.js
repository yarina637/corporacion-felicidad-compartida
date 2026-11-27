const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const path = require('path');
const multer = require('multer');

const app = express();
const PORT = process.env.PORT || 3002;


// Permite que Express sirva todos los archivos HTML, CSS y JS que estén en la raíz del proyecto
app.use(express.static(__dirname));

// Configuraciones básicas
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Servir la página web y la carpeta de imágenes/uploads desde 'public'
app.use(express.static(path.join(__dirname, 'public')));

// Configuración de multer para guardar fotos en public/uploads/
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'public/uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, 'caso-' + Date.now() + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

// Conexión a tu MySQL de XAMPP
// Conexión a MySQL en la nube (con respaldo local para pruebas)
const db = mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'fundacion_luz_db',
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined
});

db.connect((err) => {
    if (err) {
        console.error('❌ Error conectando a MySQL:', err.message);
        return;
    }
    console.log('✅ Conectado exitosamente a la base de datos MySQL');
});


// RUTA 1: Obtener todo el historial de notas (GET)
app.get('/api/notas', (req, res) => {
    const sql = 'SELECT * FROM historial_notas ORDER BY fecha_creacion DESC';
    db.query(sql, (err, resultados) => {
        if (err) {
            return res.status(500).json({ error: 'Error al consultar las notas' });
        }
        res.json(resultados);
    });
});

// RUTA 2: Guardar una nueva nota con foto opcional (POST)
app.post('/api/notas', upload.single('imagen'), (req, res) => {
    const { autor, categoria, mensaje } = req.body;
    
    if (!mensaje) {
        return res.status(400).json({ error: 'El mensaje no puede estar vacío' });
    }

    // Si el usuario subió una foto, guardamos su ruta web (/uploads/nombre.jpg), de lo contrario null
    const imagenUrl = req.file ? `/uploads/${req.file.filename}` : null;

    const sql = 'INSERT INTO historial_notas (autor, categoria, mensaje, imagen) VALUES (?, ?, ?, ?)';
    db.query(sql, [autor || 'Equipo Fundación', categoria || 'General', mensaje, imagenUrl], (err, resultado) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ error: 'Error al guardar la nota' });
        }
        res.json({ 
            id: resultado.insertId, 
            mensaje: 'Nota guardada correctamente',
            imagen: imagenUrl
        });
    });
});

// RUTA 3: Eliminar una nota por su ID (DELETE)
app.delete('/api/notas/:id', (req, res) => {
    const { id } = req.params;
    const sql = 'DELETE FROM historial_notas WHERE id = ?';
    
    db.query(sql, [id], (err, resultado) => {
        if (err) {
            return res.status(500).json({ error: 'Error al eliminar la nota' });
        }
        res.json({ mensaje: 'Nota eliminada correctamente' });
    });
});

// RUTA 6: Actualizar una nota existente por su ID (PUT)
app.put('/api/notas/:id', upload.single('imagen'), (req, res) => {
    const { id } = req.params;
    const { autor, categoria, mensaje } = req.body;

    if (!mensaje) {
        return res.status(400).json({ error: 'El mensaje no puede estar vacío' });
    }

    // 1. Primero verificamos si hay una nueva imagen o si mantenemos la anterior
    if (req.file) {
        const imagenUrl = `/uploads/${req.file.filename}`;
        const sql = 'UPDATE historial_notas SET autor = ?, categoria = ?, mensaje = ?, imagen = ? WHERE id = ?';
        db.query(sql, [autor || 'Equipo Fundación', categoria || 'General', mensaje, imagenUrl, id], (err, resultado) => {
            if (err) return res.status(500).json({ error: 'Error al actualizar la nota con imagen' });
            res.json({ mensaje: 'Nota actualizada correctamente', imagen: imagenUrl });
        });
    } else {
        // Si no subió foto nueva, NO tocamos la columna de la imagen
        const sql = 'UPDATE historial_notas SET autor = ?, categoria = ?, mensaje = ? WHERE id = ?';
        db.query(sql, [autor || 'Equipo Fundación', categoria || 'General', mensaje, id], (err, resultado) => {
            if (err) return res.status(500).json({ error: 'Error al actualizar la nota' });
            res.json({ mensaje: 'Nota actualizada correctamente' });
        });
    }
});

const bcrypt = require('bcrypt');

// RUTA 4: Iniciar sesión de administrador (POST)
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;

    const sql = 'SELECT * FROM usuarios WHERE email = ?';
    db.query(sql, [email], async (err, resultados) => {
        if (err) return res.status(500).json({ error: 'Error en el servidor' });
        if (resultados.length === 0) return res.status(401).json({ error: 'Credenciales inválidas' });

        const usuario = resultados[0];
        const passwordValida = await bcrypt.compare(password, usuario.password);

        if (!passwordValida) {
            return res.status(401).json({ error: 'Contraseña incorrecta' });
        }

        res.json({ 
            success: true, 
            mensaje: 'Bienvenido', 
            usuario: { nombre: usuario.nombre, email: usuario.email } 
        });
    });
});


// RUTA 5: Guardar solicitud de apoyo de la Brújula Emocional (POST)
app.post('/api/solicitudes', (req, res) => {
    const { nombre, telefono, areaApoyo, detalle } = req.body;
    if (!nombre || !telefono || !areaApoyo) {
        return res.status(400).json({ error: 'Faltan campos obligatorios' });
    }
    const sql = 'INSERT INTO solicitudes_apoyo (nombre, telefono, area_apoyo, detalle) VALUES (?, ?, ?, ?)';
    db.query(sql, [nombre, telefono, areaApoyo, detalle || 'Sin detalles'], (err, resultado) => {
        if (err) return res.status(500).json({ error: 'Error al registrar en la base de datos' });
        res.json({ success: true, mensaje: 'Solicitud guardada con éxito' });
    });
});

// ==========================================
// --- RUTAS DE ARTÍCULOS Y GUÍAS (SERVER.JS) ---
// ==========================================

// 1. Obtener todos los artículos
app.get('/api/articulos', (req, res) => {
    db.query('SELECT * FROM articulos ORDER BY id DESC', (err, resultados) => {
        if (err) return res.status(500).json({ error: 'Error al consultar los artículos' });
        res.json(resultados);
    });
});

// 2. Obtener UN artículo individual por su ID (¡Ponla AQUÍ arriba para que Express la encuentre rápido!)
app.get('/api/articulos/:id', (req, res) => {
    const { id } = req.params;
    db.query('SELECT * FROM articulos WHERE id = ?', [id], (err, resultados) => {
        if (err) return res.status(500).json({ error: 'Error al consultar el artículo' });
        if (resultados.length === 0) return res.status(404).json({ error: 'Artículo no encontrado' });
        res.json(resultados[0]);
    });
});

// 3. Crear artículo
app.post('/api/articulos', upload.single('imagen'), (req, res) => {
    if (!req.body) {
        return res.status(400).json({ error: 'No se recibieron los datos del formulario' });
    }

    const { titulo, categoria, resumen, contenido } = req.body;
    const imagen = req.file ? `/uploads/${req.file.filename}` : null;

    const sql = 'INSERT INTO articulos (titulo, categoria, resumen, contenido, imagen) VALUES (?, ?, ?, ?, ?)';
    db.query(sql, [titulo, categoria, resumen, contenido, imagen], (err, resultado) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ error: 'Error al crear el artículo' });
        }
        res.json({ mensaje: '¡Artículo creado con éxito!' });
    });
});

// 4. Actualizar artículo
app.put('/api/articulos/:id', upload.single('imagen'), (req, res) => {
    const { id } = req.params;
    const { titulo, categoria, resumen, contenido } = req.body;
    
    if (req.file) {
        const imagen = `/uploads/${req.file.filename}`;
        const sql = 'UPDATE articulos SET titulo = ?, categoria = ?, resumen = ?, contenido = ?, imagen = ? WHERE id = ?';
        db.query(sql, [titulo, categoria, resumen, contenido, imagen, id], (err, resultado) => {
            if (err) return res.status(500).json({ error: 'Error al actualizar el artículo' });
            res.json({ mensaje: '¡Artículo actualizado con éxito!' });
        });
    } else {
        const sql = 'UPDATE articulos SET titulo = ?, categoria = ?, resumen = ?, contenido = ? WHERE id = ?';
        db.query(sql, [titulo, categoria, resumen, contenido, id], (err, resultado) => {
            if (err) return res.status(500).json({ error: 'Error al actualizar el artículo' });
            res.json({ mensaje: '¡Artículo actualizado con éxito!' });
        });
    }
});

// 5. Eliminar artículo
app.delete('/api/articulos/:id', (req, res) => {
    const { id } = req.params;
    db.query('DELETE FROM articulos WHERE id = ?', [id], (err, resultado) => {
        if (err) return res.status(500).json({ error: 'Error al eliminar el artículo' });
        res.json({ mensaje: '¡Artículo eliminado correctamente!' });
    });
});


// ==================== ENDPOINTS DE EMPRENDIMIENTOS ====================

// 1. Obtener todos los emprendimientos
app.get('/api/emprendimientos', (req, res) => {
    const query = "SELECT * FROM emprendimientos ORDER BY id DESC";
    db.query(query, (err, results) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ error: "Error al obtener los emprendimientos" });
        }
        res.json(results);
    });
});

// 2. Crear un nuevo emprendimiento (con subida de imagen con Multer)
app.post('/api/emprendimientos', upload.single('imagen'), (req, res) => {
    const { nombre_negocio, nombre_emprendedor, categoria, descripcion, whatsapp } = req.body;
    const imagen = req.file ? `/uploads/${req.file.filename}` : null;

    const query = "INSERT INTO emprendimientos (nombre_negocio, nombre_emprendedor, categoria, descripcion, whatsapp, imagen) VALUES (?, ?, ?, ?, ?, ?)";
    
    db.query(query, [nombre_negocio, nombre_emprendedor, categoria, descripcion, whatsapp, imagen], (err, result) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ error: "Error al guardar el emprendimiento" });
        }
        res.json({ mensaje: "Emprendimiento creado con éxito", id: result.insertId });
    });
});


// Encender el servidor
app.listen(PORT, () => {
    console.log(`🚀 Servidor corriendo en: http://localhost:${PORT}`);
});
