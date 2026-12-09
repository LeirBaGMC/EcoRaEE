/* Migracion 12 (repo cloud): Transactional Outbox y registro idempotente del consumidor.
   Idempotente: se puede ejecutar varias veces. */
USE ecoraee_cloud;
GO
IF OBJECT_ID(N'dbo.evento_outbox', N'U') IS NULL
CREATE TABLE dbo.evento_outbox (
  id_outbox       BIGINT IDENTITY(1,1) PRIMARY KEY,
  id_evento       UNIQUEIDENTIFIER NOT NULL CONSTRAINT uq_outbox_evento UNIQUE,
  tipo_evento     NVARCHAR(80)  NOT NULL,
  version_evento  TINYINT       NOT NULL,
  ocurrido_en     DATETIME2(3)  NOT NULL,
  origen          NVARCHAR(40)  NOT NULL,
  id_correlacion  NVARCHAR(64)  NOT NULL,
  carga           NVARCHAR(MAX) NOT NULL,
  estado          NVARCHAR(12)  NOT NULL CONSTRAINT df_outbox_estado DEFAULT 'PENDIENTE'
                  CONSTRAINT ck_outbox_estado CHECK (estado IN ('PENDIENTE','PUBLICADO','FALLIDO')),
  intentos        INT           NOT NULL CONSTRAINT df_outbox_intentos DEFAULT 0,
  publicado_en    DATETIME2(3)  NULL,
  ultimo_error    NVARCHAR(400) NULL
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'ix_outbox_pendientes')
  CREATE INDEX ix_outbox_pendientes ON dbo.evento_outbox (id_outbox) WHERE estado = 'PENDIENTE';
GO
IF OBJECT_ID(N'dbo.evento_procesado', N'U') IS NULL
CREATE TABLE dbo.evento_procesado (
  id_evento       UNIQUEIDENTIFIER PRIMARY KEY,   -- clave de idempotencia: un evento se procesa una vez
  tipo_evento     NVARCHAR(80)  NOT NULL,
  id_correlacion  NVARCHAR(64)  NOT NULL,
  ocurrido_en     DATETIME2(3)  NOT NULL,
  procesado_en    DATETIME2(3)  NOT NULL CONSTRAINT df_procesado_en DEFAULT SYSUTCDATETIME(),
  resumen         NVARCHAR(400) NULL
);
GO
