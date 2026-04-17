/**
 * ====================================================
 *  مكتب المحاماة - الباك اند
 *  Law Firm Backend — Node.js + Express
 * ====================================================
 *  Routes:
 *    POST /api/contact      → حفظ طلب استشارة جديد
 *    GET  /api/contacts     → عرض جميع الطلبات (أدمن)
 *    DELETE /api/contacts/:id → حذف طلب (أدمن)
 *    Static files served from current directory
 * ====================================================
 */

const express = require('express');
const fs      = require('fs');
const path    = require('path');

const app  = express();
const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, 'contacts.json');

// ── Middleware ──────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// CORS — allow all origins in development
app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
});

// Serve static files (index.html, x.css, x.js)
app.use(express.static(__dirname));

// ── Helpers ─────────────────────────────────────────

/** Load contacts array from JSON file */
function loadContacts() {
    if (!fs.existsSync(DB_FILE)) return [];
    try {
        return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    } catch {
        return [];
    }
}

/** Save contacts array to JSON file */
function saveContacts(contacts) {
    fs.writeFileSync(DB_FILE, JSON.stringify(contacts, null, 2), 'utf8');
}

/** Simple input sanitizer */
function sanitize(str) {
    if (typeof str !== 'string') return '';
    return str.trim().slice(0, 1000);
}

/** Validate Egyptian/international phone */
function isValidPhone(phone) {
    return /^[\d\s\+\-]{7,20}$/.test(phone);
}

// ── Routes ───────────────────────────────────────────

/**
 * POST /api/contact
 * Body: { name, phone, email?, service, message }
 */
app.post('/api/contact', (req, res) => {
    const { name, phone, email, service, message } = req.body;

    // ── Validation ──
    const errors = [];

    if (!name || sanitize(name).length < 2)
        errors.push('الاسم مطلوب ويجب أن يكون حرفين على الأقل');

    if (!phone || !isValidPhone(sanitize(phone)))
        errors.push('رقم الجوال غير صحيح');

    if (email && email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
        errors.push('البريد الإلكتروني غير صحيح');

    const validServices = ['commercial', 'family', 'criminal', 'real-estate', 'debt', 'other'];
    if (!service || !validServices.includes(service))
        errors.push('نوع الاستشارة مطلوب');

    if (!message || sanitize(message).length < 10)
        errors.push('تفاصيل القضية مطلوبة (10 أحرف على الأقل)');

    if (errors.length > 0) {
        return res.status(400).json({ success: false, errors });
    }

    // ── Save ──
    const contacts = loadContacts();

    const newContact = {
        id:        Date.now().toString(),
        name:      sanitize(name),
        phone:     sanitize(phone),
        email:     email ? sanitize(email) : '',
        service:   service,
        message:   sanitize(message),
        status:    'new',          // new | read | done
        createdAt: new Date().toISOString()
    };

    contacts.unshift(newContact);   // newest first
    saveContacts(contacts);

    console.log(`[${new Date().toLocaleString('ar-EG')}] طلب جديد من: ${newContact.name} (${newContact.phone})`);

    return res.status(201).json({
        success: true,
        message: 'تم استلام طلبك بنجاح. سيتواصل معك فريقنا خلال 24 ساعة.',
        id: newContact.id
    });
});

/**
 * GET /api/contacts
 * Returns all contact submissions (admin use)
 * Optional query: ?status=new|read|done
 */
app.get('/api/contacts', (req, res) => {
    let contacts = loadContacts();

    if (req.query.status) {
        contacts = contacts.filter(c => c.status === req.query.status);
    }

    return res.json({
        success: true,
        total: contacts.length,
        contacts
    });
});

/**
 * PATCH /api/contacts/:id/status
 * Body: { status: "new" | "read" | "done" }
 */
app.patch('/api/contacts/:id/status', (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['new', 'read', 'done'];
    if (!validStatuses.includes(status)) {
        return res.status(400).json({ success: false, message: 'حالة غير صحيحة' });
    }

    const contacts = loadContacts();
    const idx = contacts.findIndex(c => c.id === id);

    if (idx === -1) {
        return res.status(404).json({ success: false, message: 'الطلب غير موجود' });
    }

    contacts[idx].status = status;
    saveContacts(contacts);

    return res.json({ success: true, contact: contacts[idx] });
});

/**
 * DELETE /api/contacts/:id
 * Deletes a single contact by id
 */
app.delete('/api/contacts/:id', (req, res) => {
    const { id } = req.params;
    let contacts = loadContacts();
    const before = contacts.length;

    contacts = contacts.filter(c => c.id !== id);

    if (contacts.length === before) {
        return res.status(404).json({ success: false, message: 'الطلب غير موجود' });
    }

    saveContacts(contacts);
    return res.json({ success: true, message: 'تم الحذف بنجاح' });
});

// ── Fallback: serve index.html for any unknown route ─
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// ── Start ────────────────────────────────────────────
app.listen(PORT, () => {
    console.log('');
    console.log('  ⚖️  مكتب المحاماة — الباك اند يعمل');
    console.log(`  🌐  http://localhost:${PORT}`);
    console.log(`  📋  الطلبات: http://localhost:${PORT}/api/contacts`);
    console.log('');
});
