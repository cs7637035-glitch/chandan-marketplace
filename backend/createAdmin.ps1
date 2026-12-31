$ErrorActionPreference = "Stop"
$node = (Get-Command node -ErrorAction Stop).Source
$script = Join-Path $PSScriptRoot "createAdmin.js"
$name = Read-Host "Admin name"
$email = Read-Host "Admin email"
$securePassword = Read-Host "Admin password (at least 8 characters)" -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try {
    $env:MARKETPLACE_ADMIN_NAME = $name
    $env:MARKETPLACE_ADMIN_EMAIL = $email
    $env:MARKETPLACE_ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    & $node $script
    if ($LASTEXITCODE -ne 0) { throw "Admin account create nahi hua." }
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    Remove-Item Env:MARKETPLACE_ADMIN_NAME -ErrorAction SilentlyContinue
    Remove-Item Env:MARKETPLACE_ADMIN_EMAIL -ErrorAction SilentlyContinue
    Remove-Item Env:MARKETPLACE_ADMIN_PASSWORD -ErrorAction SilentlyContinue
    $securePassword.Dispose()
}