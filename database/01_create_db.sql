USE master;
GO
IF DB_ID(N'Echord') IS NULL
BEGIN
	CREATE DATABASE EChord;
END;
GO

SELECT name
FROM sys.databases
WHERE name = N'EChord';
GO