$ErrorActionPreference='Stop'
$identifiers = @('companyadmin','superadmin','manager','asisten')
foreach($id in $identifiers){
  $session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
  $bodyObj = @{
    query = 'mutation WebLogin($input: WebLoginInput!) { webLogin(input: $input) { success message user { id username role } assignments { companies { id name } divisions { id name estateId } } sessionId } }'
    variables = @{ input = @{ identifier = $id; password = 'demo123' } }
  }
  $body = $bodyObj | ConvertTo-Json -Depth 10
  try {
    $resp = Invoke-RestMethod -Uri 'http://localhost:8080/graphql' -Method Post -WebSession $session -ContentType 'application/json' -Body $body
    $login = $resp.data.webLogin
    if($null -ne $login -and $login.success -eq $true){
      Write-Output ("SUCCESS {0} role={1} companies={2} divisions={3}" -f $id, $login.user.role, @($login.assignments.companies).Count, @($login.assignments.divisions).Count)
    } else {
      Write-Output ("FAIL {0} message={1}" -f $id, $login.message)
    }
  } catch {
    Write-Output ("ERROR {0} => {1}" -f $id, $_.Exception.Message)
  }
}
