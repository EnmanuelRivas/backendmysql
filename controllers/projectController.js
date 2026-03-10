const pool = require("../db");

async function projectExists(projectId) {
  const [rows] = await pool.query("SELECT id FROM projects WHERE id = ?", [projectId]);
  return rows.length > 0;
}

async function userExists(userId) {
  const [rows] = await pool.query("SELECT id FROM users WHERE id = ?", [userId]);
  return rows.length > 0;
}

exports.getAllProjects = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `
        SELECT
          p.id,
          p.title,
          p.short_description,
          p.user_id,
          p.created_at,
          u.name AS owner_name,
          u.email AS owner_email
        FROM projects p
        INNER JOIN users u ON u.id = p.user_id
        ORDER BY p.id DESC
      `,
    );

    res.json(rows);
  } catch (error) {
    console.error("Error al obtener proyectos:", error);
    res.status(500).json({ error: "Error al obtener proyectos" });
  }
};

exports.getProjectById = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `
        SELECT
          p.id,
          p.title,
          p.short_description,
          p.user_id,
          p.created_at,
          u.name AS owner_name,
          u.email AS owner_email
        FROM projects p
        INNER JOIN users u ON u.id = p.user_id
        WHERE p.id = ?
      `,
      [req.params.id],
    );

    if (!rows.length) {
      return res.status(404).json({ error: "Proyecto no encontrado" });
    }

    res.json(rows[0]);
  } catch (error) {
    console.error("Error al obtener proyecto:", error);
    res.status(500).json({ error: "Error al obtener proyecto" });
  }
};

exports.createProject = async (req, res) => {
  const { title, shortDescription, userId } = req.body;

  if (!title || !userId) {
    return res.status(400).json({ error: "Título y usuario son obligatorios" });
  }

  try {
    if (!(await userExists(userId))) {
      return res.status(400).json({ error: "Usuario inválido" });
    }

    const [result] = await pool.query(
      "INSERT INTO projects (title, short_description, user_id) VALUES (?, ?, ?)",
      [title, shortDescription || null, userId],
    );

    const [rows] = await pool.query("SELECT * FROM projects WHERE id = ?", [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (error) {
    console.error("Error al crear proyecto:", error);
    res.status(500).json({ error: "Error al crear proyecto" });
  }
};

exports.updateProject = async (req, res) => {
  const projectId = req.params.id;
  const { title, shortDescription, userId } = req.body;

  if (!title || !userId) {
    return res.status(400).json({ error: "Título y usuario son obligatorios" });
  }

  try {
    if (!(await projectExists(projectId))) {
      return res.status(404).json({ error: "Proyecto no encontrado" });
    }

    if (!(await userExists(userId))) {
      return res.status(400).json({ error: "Usuario inválido" });
    }

    await pool.query(
      "UPDATE projects SET title = ?, short_description = ?, user_id = ? WHERE id = ?",
      [title, shortDescription || null, userId, projectId],
    );

    const [lastChanges] = await pool.query(
      "SELECT changed_at FROM project_changes WHERE project_id = ? ORDER BY changed_at DESC LIMIT 1",
      [projectId],
    );

    let shouldLog = false;
    if (!lastChanges.length) {
      shouldLog = true;
    } else {
      const lastChangeTime = new Date(lastChanges[0].changed_at).getTime();
      const now = Date.now();
      const diffMs = now - lastChangeTime;
      const thirtyMinutesMs = 30 * 60 * 1000;
      shouldLog = diffMs >= thirtyMinutesMs;
    }

    if (shouldLog) {
      await pool.query("INSERT INTO project_changes (project_id) VALUES (?)", [projectId]);
    }

    const [rows] = await pool.query("SELECT * FROM projects WHERE id = ?", [projectId]);
    res.json(rows[0]);
  } catch (error) {
    console.error("Error al actualizar proyecto:", error);
    res.status(500).json({ error: "Error al actualizar proyecto" });
  }
};

exports.deleteProject = async (req, res) => {
  const projectId = req.params.id;

  try {
    if (!(await projectExists(projectId))) {
      return res.status(404).json({ error: "Proyecto no encontrado" });
    }

    await pool.query("DELETE FROM projects WHERE id = ?", [projectId]);
    res.json({ message: "Proyecto eliminado con éxito" });
  } catch (error) {
    console.error("Error al eliminar proyecto:", error);
    res.status(500).json({ error: "Error al eliminar proyecto" });
  }
};

exports.getProjectChanges = async (req, res) => {
  const projectId = req.params.id;

  try {
    if (!(await projectExists(projectId))) {
      return res.status(404).json({ error: "Proyecto no encontrado" });
    }

    const [rows] = await pool.query(
      "SELECT id, project_id, changed_at FROM project_changes WHERE project_id = ? ORDER BY changed_at DESC",
      [projectId],
    );

    res.json(rows);
  } catch (error) {
    console.error("Error al obtener historial del proyecto:", error);
    res.status(500).json({ error: "Error al obtener historial del proyecto" });
  }
};