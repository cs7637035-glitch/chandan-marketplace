$ErrorActionPreference = "Stop"
$envPath = Join-Path $PSScriptRoot ".env"
if (-not (Test-Path -LiteralPath $envPath)) { throw ".env file nahi mili." }
$content = [IO.File]::ReadAllText($envPath)
if ($content -notmatch '(?m)^MONGO_URI=') { throw "MONGO_URI line nahi mili." }

$securePassword = Read-Host "Atlas ka naya password" -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try {
    $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    if ([string]::IsNullOrWhiteSpace($password)) { throw "Password khaali hai." }
    $encoded = [Uri]::EscapeDataString($password)
    $uri = "mongodb+srv://cs7637035_db_user:${encoded}@cluster0.muo124f.mongodb.net/chandan_marketplace?retryWrites=true&w=majority"
    $content = [regex]::Replace($content, '(?m)^MONGO_URI=[^\r\n]*', "MONGO_URI=$uri")
    [IO.File]::WriteAllText($envPath, $content, (New-Object System.Text.UTF8Encoding($false)))
    Write-Host "Atlas connection saved."
}
finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    $password = $null
    $encoded = $null
    $uri = $null
    $securePassword.Dispose()
}
