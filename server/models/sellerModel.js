  import { pool } from '../config/db.js';

  const Seller = {
    createTable: async () => {
      const query = `
        CREATE TABLE IF NOT EXISTS sellers (
          id SERIAL PRIMARY KEY,
          owner_name VARCHAR(255) NOT NULL,
          email VARCHAR(255) UNIQUE NOT NULL,
          password VARCHAR(255) NOT NULL,
          phone VARCHAR(20) NOT NULL,
          gst_number VARCHAR(50),
          gst_document TEXT,
          pan_number VARCHAR(50) NOT NULL,
          store_name VARCHAR(255) NOT NULL,
          store_description TEXT,
          pickup_address TEXT NOT NULL,
          city VARCHAR(100) NOT NULL,
          state VARCHAR(100) NOT NULL,
          pincode VARCHAR(20) NOT NULL,
          shipping_type VARCHAR(50) DEFAULT 'standard',
          account_holder VARCHAR(255) NOT NULL,
          bank_name VARCHAR(255) NOT NULL,
          ifsc_code VARCHAR(50) NOT NULL,
          account_number VARCHAR(100) NOT NULL,
          referral_code VARCHAR(50),
          reset_otp VARCHAR(10),
          otp_expiry TIMESTAMP,
          status VARCHAR(50) DEFAULT 'active',
          shypfy_pickup_alias VARCHAR(255),
          shypfy_return_alias VARCHAR(255),
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `;
      await pool.query(query);

      // for databases created before these columns existed
      await pool.query(`ALTER TABLE sellers ADD COLUMN IF NOT EXISTS shypfy_pickup_alias VARCHAR(255);`);
      await pool.query(`ALTER TABLE sellers ADD COLUMN IF NOT EXISTS shypfy_return_alias VARCHAR(255);`);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS order_shipments (
          id SERIAL PRIMARY KEY,
          order_id TEXT NOT NULL,
          seller_id TEXT,
          shipment_order_number TEXT NOT NULL,
          pickup_alias TEXT,
          tracking_id TEXT,
          amount NUMERIC(12,2),
          status TEXT NOT NULL DEFAULT 'pending',
          error TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE (order_id, shipment_order_number)
        );
      `);
    },

    findAll: async () => {
      const res = await pool.query(
        `SELECT
          id, owner_name, email, phone, gst_number, gst_document, pan_number,
          store_name, store_description, pickup_address,
          city, state, pincode, shipping_type, account_holder, bank_name, ifsc_code,
          account_number, referral_code, status, shypfy_pickup_alias, shypfy_return_alias, created_at
        FROM sellers ORDER BY created_at DESC`
      );
      return res.rows;
    },

    findByEmail: async (email) => {
      const res = await pool.query('SELECT * FROM sellers WHERE email = $1', [email]);
      return res.rows[0];
    },

    findById: async (id) => {
      const res = await pool.query(
        `SELECT
          id, owner_name, email, phone, gst_number, gst_document, pan_number,
          store_name, store_description, pickup_address,
          city, state, pincode, shipping_type, account_holder, bank_name, ifsc_code,
          referral_code, status, shypfy_pickup_alias, shypfy_return_alias,
          RIGHT(account_number, 4) AS account_last4
        FROM sellers WHERE id = $1`,
        [id]
      );
      return res.rows[0];
    },

    // seller edits own profile - only these columns can ever be changed here
    updateProfile: async (id, data) => {
      const allowed = [
        'owner_name', 'phone', 'store_name', 'store_description', 'pickup_address',
        'city', 'state', 'pincode', 'gst_number', 'pan_number',
        'account_holder', 'bank_name', 'ifsc_code', 'account_number'
      ];
      const keys = Object.keys(data).filter((k) => allowed.includes(k));
      if (keys.length) {
        const sets = keys.map((k, i) => `${k} = $${i + 1}`).join(', ');
        await pool.query(
          `UPDATE sellers SET ${sets} WHERE id = $${keys.length + 1}`,
          [...keys.map((k) => data[k]), id]
        );
      }
      return Seller.findById(id);
    },

    create: async (data) => {
      const {
        owner_name,
        email,
        password,
        phone,
        gst_number,
        gst_document,
        pan_number,
        store_name,
        store_description,
        pickup_address,
        city,
        state,
        pincode,
        shipping_type,
        account_holder,
        bank_name,
        ifsc_code,
        account_number,
        referral_code
      } = data;

      const res = await pool.query(
        `INSERT INTO sellers (
          owner_name, email, password, phone, gst_number, gst_document, pan_number,
          store_name, store_description, pickup_address,
          city, state, pincode, shipping_type, account_holder, bank_name, ifsc_code, account_number, referral_code
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
        RETURNING id, store_name, owner_name, email, referral_code, pickup_address, city, state, pincode, status`,
        [
          owner_name,
          email,
          password,
          phone,
          gst_number || null,
          gst_document || null,
          pan_number,
          store_name,
          store_description,
          pickup_address,
          city,
          state,
          pincode,
          shipping_type || 'standard',
          account_holder,
          bank_name,
          ifsc_code,
          account_number,
          referral_code || null
        ]
      );
      return res.rows[0];
    }
  };

  export default Seller;