# Fix Apollo Client imports for Next.js App Router compatibility
$files = Get-ChildItem -Path "e:\agrinova\apps\web" -Recurse -Include "*.tsx","*.ts" -File | Where-Object { $_.FullName -notmatch 'node_modules' }

$count = 0
foreach ($file in $files) {
    try {
        $content = Get-Content $file.FullName -Raw -ErrorAction Stop
        
        if ($content -match "from '@apollo/client'") {
            $originalContent = $content
            
            # Replace the import statement
            $content = $content -replace "from '@apollo/client';", "from '@apollo/client/react/hooks';"
            
            if ($content -ne $originalContent) {
                Set-Content -Path $file.FullName -Value $content -NoNewline
                $count++
                Write-Host "Fixed: $($file.Name)"
            }
        }
    } catch {
        Write-Host "Error processing $($file.Name): $_"
    }
}

Write-Host "`nTotal files fixed: $count"
