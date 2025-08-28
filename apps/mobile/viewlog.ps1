# Script untuk melihat log React Native JS di device Android dengan auto-restart adb

# Cek apakah adb tersedia
if (-not (Get-Command adb -ErrorAction SilentlyContinue)) {
    Write-Host "❌ adb tidak ditemukan. Pastikan Android SDK platform-tools sudah ada di PATH."
    exit 1
}

Write-Host "🔄 Restart adb server..."
adb kill-server
adb start-server

# Tampilkan daftar device
Write-Host "📱 Mengecek device yang terhubung..."
$devices = adb devices | Select-String "device$"

if ($devices.Count -eq 0) {
    Write-Host "⚠️ Tidak ada device terdeteksi. Cek USB Debugging dan kabel."
    exit 1
} else {
    Write-Host "✅ Device terdeteksi:`n$devices"
}

# Jalankan logcat khusus ReactNativeJS
Write-Host "`n📖 Menampilkan log React Native JS..."
adb logcat *:S ReactNativeJS:V
