USE ecoraee_cloud;
GO
IF COL_LENGTH('dbo.usuario', 'version_clave') IS NULL
    ALTER TABLE dbo.usuario ADD version_clave INT NOT NULL CONSTRAINT DF_usuario_version_clave DEFAULT 0;
GO
IF COL_LENGTH('dbo.usuario', 'requiere_cambiar_clave') IS NULL
    ALTER TABLE dbo.usuario ADD requiere_cambiar_clave BIT NOT NULL CONSTRAINT DF_usuario_requiere_cambiar_clave DEFAULT 0;
GO
