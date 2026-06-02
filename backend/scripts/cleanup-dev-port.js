const { execFileSync, spawnSync } = require('node:child_process');
const path = require('node:path');

if (process.platform !== 'win32') {
  process.exit(0);
}

const backendRoot = path.resolve(__dirname, '..').toLowerCase();
const port = Number(process.env.PORT ?? 4000);
const excludePids = new Set(
  (process.env.EXCLUDE_PIDS ?? '')
    .split(',')
    .map((value) => Number(value.trim()))
    .filter((value) => Number.isInteger(value) && value > 0),
);

excludePids.add(process.pid);
if (Number.isInteger(process.ppid) && process.ppid > 0) {
  excludePids.add(process.ppid);
}

function readJsonFromPowerShell(command) {
  const result = spawnSync(
    'powershell',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', command],
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );

  if (result.error) {
    throw result.error;
  }

  const output = (result.stdout ?? '').trim();
  if (!output) {
    return [];
  }

  const parsed = JSON.parse(output);
  return Array.isArray(parsed) ? parsed : [parsed];
}

function getProcesses() {
  return readJsonFromPowerShell(
    "Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine | ConvertTo-Json -Compress -Depth 2",
  );
}

function getPortOwners() {
  return readJsonFromPowerShell(
    `Get-NetTCPConnection -LocalPort ${port} -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess | ConvertTo-Json -Compress`,
  ).map((value) => Number(value)).filter((value) => Number.isInteger(value) && value > 0);
}

function isBackendProcess(processInfo) {
  const name = String(processInfo.Name ?? '').toLowerCase();
  const commandLine = String(processInfo.CommandLine ?? '').toLowerCase();

  if (!['node.exe', 'npm.exe'].includes(name)) {
    return false;
  }

  if (excludePids.has(Number(processInfo.ProcessId))) {
    return false;
  }

  return commandLine.includes(backendRoot);
}

function killProcessTree(pid) {
  try {
    execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    const stderr = String(error?.stderr ?? '');
    const stdout = String(error?.stdout ?? '');
    const message = [stderr, stdout, String((error && error.message) || error)].filter(Boolean).join('\n');
    const normalized = message.toLowerCase();

    if (normalized.includes('not found') || normalized.includes('no running instance') || normalized.includes('cannot terminate itself')) {
      return;
    }

    console.warn(`Unable to stop process ${pid}: ${message}`);
  }
}

for (let attempt = 0; attempt < 5; attempt += 1) {
  const processes = getProcesses();
  const candidates = new Set();

  for (const processInfo of processes) {
    if (isBackendProcess(processInfo)) {
      candidates.add(Number(processInfo.ProcessId));
    }
  }

  for (const pid of getPortOwners()) {
    if (!excludePids.has(pid)) {
      candidates.add(pid);
    }
  }

  if (candidates.size === 0) {
    break;
  }

  for (const pid of candidates) {
    killProcessTree(pid);
  }
}
