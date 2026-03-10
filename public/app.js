const USERS_API_URL = "/api/users";
const ROLES_API_URL = "/api/users/roles";
const PROJECTS_API_URL = "/api/projects";

const userForm = document.getElementById("user-form");
const userFormTitle = document.getElementById("form-title");
const userSaveButton = document.getElementById("save-btn");
const userCancelButton = document.getElementById("cancel-btn");
const userStatusLabel = document.getElementById("user-status");
const usersTableBody = document.getElementById("users-body");

const nameInput = document.getElementById("name");
const emailInput = document.getElementById("email");
const roleSelect = document.getElementById("role");

const projectForm = document.getElementById("project-form");
const projectFormTitle = document.getElementById("project-form-title");
const projectSaveButton = document.getElementById("project-save-btn");
const projectCancelButton = document.getElementById("project-cancel-btn");
const projectStatusLabel = document.getElementById("project-status");
const projectsTableBody = document.getElementById("projects-body");

const projectTitleInput = document.getElementById("project-title");
const projectDescriptionInput = document.getElementById("project-description");
const projectUserSelect = document.getElementById("project-user");

let userEditingId = null;
let projectEditingId = null;
let roles = [];
let usersCache = [];

function setStatus(element, message, isError = false) {
  element.textContent = message;
  element.style.color = isError ? "#b91c1c" : "#1f2937";
}

function resetUserForm() {
  userEditingId = null;
  userForm.reset();
  userFormTitle.textContent = "Agregar usuario";
  userSaveButton.textContent = "Guardar";
  userCancelButton.hidden = true;
  if (roles.length > 0) {
    roleSelect.value = String(roles[0].id);
  }
}

function resetProjectForm() {
  projectEditingId = null;
  projectForm.reset();
  projectFormTitle.textContent = "Agregar proyecto";
  projectSaveButton.textContent = "Guardar";
  projectCancelButton.hidden = true;
  if (usersCache.length > 0) {
    projectUserSelect.value = String(usersCache[0].id);
  }
}

function renderRolesOptions(roleRows) {
  roleSelect.innerHTML = "";
  roleRows.forEach((role) => {
    const option = document.createElement("option");
    option.value = String(role.id);
    option.textContent = role.name;
    roleSelect.appendChild(option);
  });
}

function renderProjectOwnersOptions(users) {
  projectUserSelect.innerHTML = "";
  users.forEach((user) => {
    const option = document.createElement("option");
    option.value = String(user.id);
    option.textContent = `${user.name} (${user.email})`;
    projectUserSelect.appendChild(option);
  });
}

async function fetchRoles() {
  try {
    const response = await fetch(ROLES_API_URL);
    if (!response.ok) {
      throw new Error("No se pudieron cargar los roles");
    }

    roles = await response.json();
    renderRolesOptions(roles);
    if (!userEditingId && roles.length > 0) {
      roleSelect.value = String(roles[0].id);
    }
  } catch (error) {
    setStatus(userStatusLabel, error.message, true);
  }
}

async function fetchUsers() {
  try {
    const response = await fetch(USERS_API_URL);
    if (!response.ok) {
      throw new Error("No se pudieron cargar los usuarios");
    }

    const users = await response.json();
    usersCache = users;
    renderUsersRows(users);
    renderProjectOwnersOptions(users);
    if (!projectEditingId && users.length > 0) {
      projectUserSelect.value = String(users[0].id);
    }

    setStatus(userStatusLabel, `Registros cargados: ${users.length}`);
  } catch (error) {
    setStatus(userStatusLabel, error.message, true);
  }
}

function renderUsersRows(users) {
  usersTableBody.innerHTML = "";

  if (!users.length) {
    const row = document.createElement("tr");
    row.innerHTML = `<td colspan="6">No hay usuarios registrados.</td>`;
    usersTableBody.appendChild(row);
    return;
  }

  users.forEach((user) => {
    const permissionsText = (user.role?.permissions || [])
      .map((permission) => permission.code)
      .join(", ");

    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${user.id}</td>
      <td>${user.name ?? ""}</td>
      <td>${user.email ?? ""}</td>
      <td>${user.role?.name ?? ""}</td>
      <td>${permissionsText}</td>
      <td class="actions-cell">
        <button type="button" data-action="edit" data-id="${user.id}">Editar</button>
        <button type="button" class="danger" data-action="delete" data-id="${user.id}">Eliminar</button>
      </td>
    `;
    usersTableBody.appendChild(row);
  });
}

async function saveUser(event) {
  event.preventDefault();

  const payload = {
    name: nameInput.value.trim(),
    email: emailInput.value.trim().toLowerCase(),
    roleId: Number(roleSelect.value),
  };

  if (!payload.name || !payload.email || !payload.roleId) {
    setStatus(userStatusLabel, "Nombre, correo y rol son obligatorios", true);
    return;
  }

  const isEditing = userEditingId !== null;
  const endpoint = isEditing ? `${USERS_API_URL}/${userEditingId}` : USERS_API_URL;
  const method = isEditing ? "PUT" : "POST";

  try {
    const response = await fetch(endpoint, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || "No se pudo guardar el usuario");
    }

    setStatus(userStatusLabel, isEditing ? "Usuario actualizado con éxito" : "Usuario creado con éxito");
    resetUserForm();
    await fetchUsers();
  } catch (error) {
    setStatus(userStatusLabel, error.message, true);
  }
}

async function deleteUser(id) {
  const confirmed = window.confirm("¿Seguro que deseas eliminar este usuario?");
  if (!confirmed) {
    return;
  }

  try {
    const response = await fetch(`${USERS_API_URL}/${id}`, { method: "DELETE" });
    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || "No se pudo eliminar el usuario");
    }

    setStatus(userStatusLabel, "Usuario eliminado con éxito");
    if (userEditingId === Number(id)) {
      resetUserForm();
    }
    await fetchUsers();
    await fetchProjects();
  } catch (error) {
    setStatus(userStatusLabel, error.message, true);
  }
}

usersTableBody.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) {
    return;
  }

  const action = button.dataset.action;
  const id = button.dataset.id;

  if (action === "delete") {
    deleteUser(id);
    return;
  }

  if (action === "edit") {
    try {
      const response = await fetch(`${USERS_API_URL}/${id}`);
      if (!response.ok) {
        throw new Error("No se pudo cargar el usuario");
      }
      const user = await response.json();
      userEditingId = user.id;
      nameInput.value = user.name || "";
      emailInput.value = user.email || "";
      roleSelect.value = String(user.role?.id || "");
      userFormTitle.textContent = "Editar usuario";
      userSaveButton.textContent = "Actualizar";
      userCancelButton.hidden = false;
      setStatus(userStatusLabel, `Editando usuario con ID ${id}`);
    } catch (error) {
      setStatus(userStatusLabel, error.message, true);
    }
  }
});

async function fetchProjects() {
  try {
    const response = await fetch(PROJECTS_API_URL);
    if (!response.ok) {
      throw new Error("No se pudieron cargar los proyectos");
    }

    const projects = await response.json();
    renderProjectsRows(projects);
    setStatus(projectStatusLabel, `Registros cargados: ${projects.length}`);
  } catch (error) {
    setStatus(projectStatusLabel, error.message, true);
  }
}

function renderProjectsRows(projects) {
  projectsTableBody.innerHTML = "";

  if (!projects.length) {
    const row = document.createElement("tr");
    row.innerHTML = `<td colspan="6">No hay proyectos registrados.</td>`;
    projectsTableBody.appendChild(row);
    return;
  }

  projects.forEach((project) => {
    const createdDate = project.created_at
      ? new Date(project.created_at).toLocaleString("es-MX")
      : "";

    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${project.id}</td>
      <td>${project.title ?? ""}</td>
      <td>${project.short_description ?? ""}</td>
      <td>${project.owner_name ?? `Usuario ${project.user_id}`}</td>
      <td>${createdDate}</td>
      <td class="actions-cell">
        <button type="button" data-action="history" data-id="${project.id}">Historial</button>
        <button type="button" data-action="edit" data-id="${project.id}">Editar</button>
        <button type="button" class="danger" data-action="delete" data-id="${project.id}">Eliminar</button>
      </td>
    `;
    projectsTableBody.appendChild(row);
  });
}

async function saveProject(event) {
  event.preventDefault();

  const payload = {
    title: projectTitleInput.value.trim(),
    shortDescription: projectDescriptionInput.value.trim(),
    userId: Number(projectUserSelect.value),
  };

  if (!payload.title || !payload.userId) {
    setStatus(projectStatusLabel, "Título y usuario son obligatorios", true);
    return;
  }

  const isEditing = projectEditingId !== null;
  const endpoint = isEditing ? `${PROJECTS_API_URL}/${projectEditingId}` : PROJECTS_API_URL;
  const method = isEditing ? "PUT" : "POST";

  try {
    const response = await fetch(endpoint, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || "No se pudo guardar el proyecto");
    }

    setStatus(projectStatusLabel, isEditing ? "Proyecto actualizado con éxito" : "Proyecto creado con éxito");
    resetProjectForm();
    await fetchProjects();
  } catch (error) {
    setStatus(projectStatusLabel, error.message, true);
  }
}

async function deleteProject(id) {
  const confirmed = window.confirm("¿Seguro que deseas eliminar este proyecto?");
  if (!confirmed) {
    return;
  }

  try {
    const response = await fetch(`${PROJECTS_API_URL}/${id}`, { method: "DELETE" });
    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || "No se pudo eliminar el proyecto");
    }

    setStatus(projectStatusLabel, "Proyecto eliminado con éxito");
    if (projectEditingId === Number(id)) {
      resetProjectForm();
    }
    await fetchProjects();
  } catch (error) {
    setStatus(projectStatusLabel, error.message, true);
  }
}

async function showProjectHistory(id) {
  try {
    const response = await fetch(`${PROJECTS_API_URL}/${id}/changes`);
    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || "No se pudo obtener el historial");
    }

    const changes = await response.json();
    if (!changes.length) {
      window.alert("Sin cambios registrados todavía");
      return;
    }

    const message = changes
      .map((change) => `#${change.id} - ${new Date(change.changed_at).toLocaleString("es-MX")}`)
      .join("\n");

    window.alert(message);
  } catch (error) {
    setStatus(projectStatusLabel, error.message, true);
  }
}

projectsTableBody.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) {
    return;
  }

  const action = button.dataset.action;
  const id = button.dataset.id;

  if (action === "delete") {
    deleteProject(id);
    return;
  }

  if (action === "history") {
    showProjectHistory(id);
    return;
  }

  if (action === "edit") {
    try {
      const response = await fetch(`${PROJECTS_API_URL}/${id}`);
      if (!response.ok) {
        throw new Error("No se pudo cargar el proyecto");
      }

      const project = await response.json();
      projectEditingId = project.id;
      projectTitleInput.value = project.title || "";
      projectDescriptionInput.value = project.short_description || "";
      projectUserSelect.value = String(project.user_id || "");
      projectFormTitle.textContent = "Editar proyecto";
      projectSaveButton.textContent = "Actualizar";
      projectCancelButton.hidden = false;
      setStatus(projectStatusLabel, `Editando proyecto con ID ${id}`);
    } catch (error) {
      setStatus(projectStatusLabel, error.message, true);
    }
  }
});

userForm.addEventListener("submit", saveUser);
userCancelButton.addEventListener("click", resetUserForm);

projectForm.addEventListener("submit", saveProject);
projectCancelButton.addEventListener("click", resetProjectForm);

async function init() {
  await fetchRoles();
  await fetchUsers();
  await fetchProjects();
}

init();
