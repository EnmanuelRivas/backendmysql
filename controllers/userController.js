const pool = require("../db");

const acceptedDomains = ["banorte.com"];
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isAllowedEmail(email) {
  if (!emailPattern.test(email || "")) {
    return false;
  }

  const domain = email.split("@").pop().toLowerCase();
  return acceptedDomains.includes(domain);
}

function normalizeUserRow(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: {
      id: row.role_id,
      name: row.role_name,
      permissions: row.permissions || [],
    },
  };
}

async function getPermissionsByRoleIds(roleIds) {
  if (!roleIds.length) {
    return new Map();
  }

  const [rows] = await pool.query(
    `
      SELECT
        rp.role_id,
        p.id,
        p.code,
        p.description
      FROM role_permissions rp
      INNER JOIN permissions p ON p.id = rp.permission_id
      WHERE rp.role_id IN (?)
      ORDER BY p.code
    `,
    [roleIds],
  );

  const permissionsMap = new Map();

  roleIds.forEach((roleId) => {
    permissionsMap.set(roleId, []);
  });

  rows.forEach((row) => {
    permissionsMap.get(row.role_id).push({
      id: row.id,
      code: row.code,
      description: row.description,
    });
  });

  return permissionsMap;
}

async function getUserByIdWithRole(userId) {
  const [rows] = await pool.query(
    `
      SELECT
        u.id,
        u.name,
        u.email,
        r.id AS role_id,
        r.name AS role_name
      FROM users u
      INNER JOIN roles r ON r.id = u.role_id
      WHERE u.id = ?
    `,
    [userId],
  );

  if (!rows.length) {
    return null;
  }

  const roleId = rows[0].role_id;
  const permissionsMap = await getPermissionsByRoleIds([roleId]);
  return normalizeUserRow({
    ...rows[0],
    permissions: permissionsMap.get(roleId) || [],
  });
}

exports.getAllUsers = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `
        SELECT
          u.id,
          u.name,
          u.email,
          r.id AS role_id,
          r.name AS role_name
        FROM users u
        INNER JOIN roles r ON r.id = u.role_id
        ORDER BY u.id DESC
      `,
    );

    const roleIds = [...new Set(rows.map((row) => row.role_id))];
    const permissionsMap = await getPermissionsByRoleIds(roleIds);

    const users = rows.map((row) =>
      normalizeUserRow({
        ...row,
        permissions: permissionsMap.get(row.role_id) || [],
      }),
    );

    res.json(users);
  } catch (error) {
    console.error("Error al obtener usuarios:", error);
    res.status(500).json({ error: "Error al obtener usuarios" });
  }
};

exports.getUserById = async (req, res) => {
  try {
    const user = await getUserByIdWithRole(req.params.id);

    if (!user) {
      return res.status(404).json({ error: "Usuario no encontrado" });
    }

    res.json(user);
  } catch (error) {
    console.error("Error al obtener usuario:", error);
    res.status(500).json({ error: "Error al obtener usuario" });
  }
};

exports.getRoles = async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT id, name FROM roles ORDER BY name");
    const roleIds = rows.map((row) => row.id);
    const permissionsMap = await getPermissionsByRoleIds(roleIds);

    const roles = rows.map((row) => ({
      id: row.id,
      name: row.name,
      permissions: permissionsMap.get(row.id) || [],
    }));

    res.json(roles);
  } catch (error) {
    console.error("Error al obtener roles:", error);
    res.status(500).json({ error: "Error al obtener roles" });
  }
};

exports.createUser = async (req, res) => {
  const { name, email, roleId } = req.body;

  if (!name || !email || !roleId) {
    return res
      .status(400)
      .json({ error: "Nombre, correo y rol son obligatorios" });
  }

  if (!isAllowedEmail(email)) {
    return res.status(400).json({
      error: `El correo debe pertenecer a uno de estos dominios: ${acceptedDomains.join(", ")}`,
    });
  }

  try {
    const [roleRows] = await pool.query("SELECT id FROM roles WHERE id = ?", [roleId]);
    if (!roleRows.length) {
      return res.status(400).json({ error: "Rol inválido" });
    }

    const [result] = await pool.query(
      "INSERT INTO users (name, email, role_id) VALUES (?, ?, ?)",
      [name, email.toLowerCase(), roleId],
    );

    const created = await getUserByIdWithRole(result.insertId);
    res.status(201).json(created);
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "El correo ya está registrado" });
    }

    console.error("Error al crear usuario:", error);
    res.status(500).json({ error: "Error al crear usuario" });
  }
};

exports.updateUser = async (req, res) => {
  const userId = req.params.id;
  const { name, email, roleId } = req.body;

  if (!name || !email || !roleId) {
    return res
      .status(400)
      .json({ error: "Nombre, correo y rol son obligatorios" });
  }

  if (!isAllowedEmail(email)) {
    return res.status(400).json({
      error: `El correo debe pertenecer a uno de estos dominios: ${acceptedDomains.join(", ")}`,
    });
  }

  try {
    const [existingRows] = await pool.query("SELECT id FROM users WHERE id = ?", [userId]);
    if (!existingRows.length) {
      return res.status(404).json({ error: "Usuario no encontrado" });
    }

    const [roleRows] = await pool.query("SELECT id FROM roles WHERE id = ?", [roleId]);
    if (!roleRows.length) {
      return res.status(400).json({ error: "Rol inválido" });
    }

    await pool.query(
      "UPDATE users SET name = ?, email = ?, role_id = ? WHERE id = ?",
      [name, email.toLowerCase(), roleId, userId],
    );

    const updated = await getUserByIdWithRole(userId);
    res.json(updated);
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "El correo ya está registrado" });
    }

    console.error("Error al actualizar usuario:", error);
    res.status(500).json({ error: "Error al actualizar usuario" });
  }
};

exports.deleteUser = async (req, res) => {
  const userId = req.params.id;

  try {
    const [rows] = await pool.query("SELECT id FROM users WHERE id = ?", [userId]);
    if (!rows.length) {
      return res.status(404).json({ error: "Usuario no encontrado" });
    }

    await pool.query("DELETE FROM users WHERE id = ?", [userId]);
    res.json({ message: "Usuario eliminado con éxito" });
  } catch (error) {
    console.error("Error al eliminar usuario:", error);
    res.status(500).json({ error: "Error al eliminar usuario" });
  }
};