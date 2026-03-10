CREATE DATABASE IF NOT EXISTS paises;
USE paises;

CREATE TABLE IF NOT EXISTS country (
	id INT AUTO_INCREMENT PRIMARY KEY,
	name VARCHAR(100) NOT NULL,
	capital VARCHAR(100),
	currency VARCHAR(50)
);

CREATE TABLE IF NOT EXISTS roles (
	id INT AUTO_INCREMENT PRIMARY KEY,
	name VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS permissions (
	id INT AUTO_INCREMENT PRIMARY KEY,
	code VARCHAR(100) NOT NULL UNIQUE,
	description VARCHAR(255)
);

CREATE TABLE IF NOT EXISTS role_permissions (
	role_id INT NOT NULL,
	permission_id INT NOT NULL,
	PRIMARY KEY (role_id, permission_id),
	CONSTRAINT fk_role_permissions_role
		FOREIGN KEY (role_id)
		REFERENCES roles (id)
		ON DELETE CASCADE,
	CONSTRAINT fk_role_permissions_permission
		FOREIGN KEY (permission_id)
		REFERENCES permissions (id)
		ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS users (
	id INT AUTO_INCREMENT PRIMARY KEY,
	name VARCHAR(120) NOT NULL,
	email VARCHAR(150) NOT NULL UNIQUE,
	role_id INT NOT NULL,
	created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
	updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT fk_users_role
		FOREIGN KEY (role_id)
		REFERENCES roles (id)
		ON DELETE RESTRICT
);

INSERT IGNORE INTO roles (id, name)
VALUES
	(1, 'admin'),
	(2, 'analyst'),
	(3, 'viewer');

INSERT IGNORE INTO permissions (id, code, description)
VALUES
	(1, 'users:create', 'Crear usuarios'),
	(2, 'users:read', 'Consultar usuarios'),
	(3, 'users:update', 'Actualizar usuarios'),
	(4, 'users:delete', 'Eliminar usuarios');

INSERT IGNORE INTO role_permissions (role_id, permission_id)
VALUES
	(1, 1),
	(1, 2),
	(1, 3),
	(1, 4),
	(2, 2),
	(2, 3),
	(3, 2);

CREATE TABLE IF NOT EXISTS projects (
	id INT AUTO_INCREMENT PRIMARY KEY,
	title VARCHAR(150) NOT NULL,
	short_description VARCHAR(255),
	user_id INT NOT NULL,
	created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT fk_projects_user
		FOREIGN KEY (user_id)
		REFERENCES users (id)
		ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS project_changes (
	id INT AUTO_INCREMENT PRIMARY KEY,
	project_id INT NOT NULL,
	changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT fk_project_changes_project
		FOREIGN KEY (project_id)
		REFERENCES projects (id)
		ON DELETE CASCADE
);