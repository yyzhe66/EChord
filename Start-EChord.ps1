param([int]$Port=18774)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$jar='target/echord-2.8.2.jar'
if(!(Test-Path $jar)){ $jar='echord-2.8.2.jar' }
if(!(Test-Path $jar)){
    mvn package
    if($LASTEXITCODE -ne 0){throw 'Build failed'}
    $jar='target/echord-2.8.2.jar'
}
if([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port -contains $Port){
    throw "Port $Port is in use. Stop the previous instance or use -Port 18772."
}
$previous=$env:ECHORD_DB_PASSWORD
try {
    while($true){
        $secret=Read-Host 'Enter SQL Server password for echord_app (not your EChord website password)' -AsSecureString
        if(!$secret.Length){continue}
        $env:ECHORD_DB_PASSWORD=[Net.NetworkCredential]::new('', $secret).Password
        $db=New-Object System.Data.SqlClient.SqlConnection
        try{
            $db.ConnectionString='Server=tcp:127.0.0.1,1433;Database=EChord;Encrypt=True;TrustServerCertificate=True;Connect Timeout=5;Pooling=False'
            $secret.MakeReadOnly()
            $db.Credential=[System.Data.SqlClient.SqlCredential]::new('echord_app',$secret)
            $db.Open()
            $query=$db.CreateCommand()
            $query.CommandText='SELECT TOP 1 user_id FROM dbo.users'
            [void]$query.ExecuteScalar()
            break
        }catch{
            if($_.Exception.GetBaseException().Number -eq 18456){Write-Warning 'SQL Server rejected echord_app. Check the database password and retry, or Ctrl+C to cancel.'}
            else{throw 'Cannot connect to EChord. Check SQL Server TCP 1433 and database permissions.'}
        }finally{$db.Dispose();$secret.Dispose()}
    }
    Write-Host "Database OK. Open http://127.0.0.1:$Port/home after startup."
    java -jar $jar "--server.port=$Port"
}finally{
    $env:ECHORD_DB_PASSWORD=$previous
}

