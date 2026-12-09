# Automatic setup (PostgreSQL without Docker). ASCII only on purpose.
# Native commands are checked via $LASTEXITCODE, so errors are not turned into exceptions here.
$ErrorActionPreference = 'Continue'
Set-Location $PSScriptRoot

function Step($m) { Write-Host ""; Write-Host "=== $m ===" -ForegroundColor Cyan }
function Fail($m) { Write-Host ""; Write-Host "ERROR: $m" -ForegroundColor Red; exit 1 }

# 1. psql
Step '1/6 Looking for PostgreSQL'
$psqlFile = Get-ChildItem 'C:\Program Files\PostgreSQL\*\bin\psql.exe' -ErrorAction SilentlyContinue |
  Sort-Object { [int]$_.Directory.Parent.Name } -Descending | Select-Object -First 1
if (-not $psqlFile) { Fail 'PostgreSQL not found in C:\Program Files\PostgreSQL. Install it from postgresql.org.' }
$psql = $psqlFile.FullName
Write-Host "Found: $psql"

# 2. port and password
Step '2/6 Connection'
$ports = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
  Where-Object { (Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue).ProcessName -eq 'postgres' } |
  Select-Object -ExpandProperty LocalPort -Unique)
$defaultPort = 5432
if ($ports.Count -gt 0) { $defaultPort = $ports[0] }
$port = Read-Host "PostgreSQL port [$defaultPort]"
if (-not $port) { $port = $defaultPort }

$sec = Read-Host 'Password of user postgres' -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
$pass = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
$env:PGPASSWORD = $pass
$env:PGCLIENTENCODING = 'UTF8'

& $psql -h localhost -p $port -U postgres -tAc "SELECT 1" | Out-Null
if ($LASTEXITCODE -ne 0) { Fail "Cannot connect to PostgreSQL on port $port. Check the port and the password. No admin rights or unknown password? Start the local database: open a SECOND PowerShell window, run .\start-local-db.cmd, keep it open, then run setup.cmd again with port 5440 and password postgres." }

# 3. databases
Step '3/6 Creating databases campushub and campushub_test'
foreach ($db in @('campushub', 'campushub_test')) {
  $exists = & $psql -h localhost -p $port -U postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$db'"
  if ("$exists".Trim() -eq '1') {
    Write-Host "$db already exists"
  } else {
    & $psql -h localhost -p $port -U postgres -c "CREATE DATABASE $db" | Out-Null
    if ($LASTEXITCODE -ne 0) { Fail "Could not create database $db" }
    Write-Host "$db created"
  }
}

# 4. .env files
Step '4/6 Writing .env and .env.test'
$enc = [Uri]::EscapeDataString($pass)
$utf8 = New-Object System.Text.UTF8Encoding($false)
$nl = [Environment]::NewLine
$q = [char]34
[IO.File]::WriteAllText("$PSScriptRoot\.env", "DATABASE_URL=${q}postgresql://postgres:$enc@localhost:$port/campushub?schema=public${q}${nl}PORT=3000${nl}", $utf8)
[IO.File]::WriteAllText("$PSScriptRoot\.env.test", "DATABASE_URL=${q}postgresql://postgres:$enc@localhost:$port/campushub_test?schema=public${q}${nl}", $utf8)
Write-Host 'Done (.env files are ignored by git)'

# 5. dependencies and migration
Step '5/6 npm install and migration'
npm install
if ($LASTEXITCODE -ne 0) { Fail 'npm install failed' }

if (Test-Path "$PSScriptRoot\prisma\migrations") { npx prisma migrate deploy } else { npx prisma migrate dev --name init }
if ($LASTEXITCODE -ne 0) { Fail 'Migration failed' }

# 6. tests
Step '6/6 Integration tests'
npm run test:e2e
if ($LASTEXITCODE -ne 0) { Fail 'Tests failed. Send the output above.' }

Write-Host ""
Write-Host 'DONE. All tests passed.' -ForegroundColor Green
Write-Host 'Start the server: npm run start:dev  ->  http://localhost:3000/api/projects'
Write-Host 'Do not forget to commit the prisma\migrations folder.'
