-- Serialize schema changes and prepare the application schema and import ledger.
DECLARE @lockResult int;
EXEC @lockResult = sys.sp_getapplock
    @Resource = N'cphrma-schema', @LockMode = N'Exclusive', @LockOwner = N'Transaction';
IF @lockResult < 0 THROW 51000, 'Could not acquire the cphrma schema lock.', 1;

SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;

IF SCHEMA_ID(N'cphrma') IS NULL EXEC(N'CREATE SCHEMA cphrma');

IF OBJECT_ID(N'cphrma.WorkbookImports', N'U') IS NULL
BEGIN
    CREATE TABLE cphrma.WorkbookImports (
        import_id nvarchar(128) PRIMARY KEY,
        imported_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END;
