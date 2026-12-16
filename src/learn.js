import { additional } from './labs.js'
// The same seed always regenerates the same dataset. No identity is used.
export const version = 2
export const count = 60
export function seed() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join(
    '',
  )
}

export const chapters = [
  'Meet the shell',
  'Find your way',
  'Files and folders',
  'Search and discovery',
  'Text editing',
  'Pipes and filters',
  'Permissions',
  'Processes and jobs',
  'Archives',
  'Bash scripting',
  'Version control',
  'Network essentials',
]

export function mission(index, id) {
  if (!/^[a-f0-9]{32}$/.test(id)) throw Error('Invalid practice seed')
  const pick = (items, at = 0) => items[parseInt(id.slice(at, at + 4), 16) % items.length]
  const place = pick(['orion', 'vega', 'apollo', 'luna', 'nova', 'atlas', 'kepler', 'cosmos'])
  const file = place + '-' + id.slice(4, 7)
  const key = id.slice(8, 16)
  const folder = 'Lab/v' + version + '-' + index + '-' + id.slice(0, 12)
  const dir = '/home/user/' + folder
  const amount = 3 + (parseInt(id.slice(16, 18), 16) % 9)
  const hidden = '.' + file
  const port = 8100 + parseInt(id.slice(18, 20), 16)
  const levels = [
    [
      'First transmission',
      'A command writes its output to the terminal. Redirect that output into a file with >.',
      'Save the word ' + file + ' in signal.txt.',
      '',
      'echo repeats its arguments.',
      'Put > before the destination filename.',
      'echo ' + file + ' > signal.txt',
      '[[ $(cat signal.txt) == ' + file + ' ]]',
    ],
    [
      'Hidden in plain sight',
      'Names starting with a dot are hidden from a normal directory listing.',
      'Find the hidden file. Copy its contents into answer.txt.',
      'echo "Keep looking." > message.txt; echo ' + key + ' > ' + hidden,
      'List all entries, including hidden ones.',
      'Use cat to read the file and > to save its contents.',
      'ls -a\ncat ' + hidden + ' > answer.txt',
      '[[ $(cat answer.txt) == ' + key + ' ]]',
    ],
    [
      'Sort the cargo',
      'Use mkdir to create directories and mv to relocate files.',
      'Create a folder named archive and move ' + file + '.log into it. Leave the other log in place.',
      'echo ' + key + ' > ' + file + '.log; echo active > current.log',
      'Make the destination directory first.',
      'mv accepts a filename followed by a folder.',
      'mkdir archive\nmv ' + file + '.log archive/',
      '[[ ! -e ' +
        file +
        '.log && $(cat archive/' +
        file +
        '.log) == ' +
        key +
        ' && $(cat current.log) == active ]]',
    ],
    [
      'Lost coordinates',
      'find walks a directory tree. Search by name to locate one file among many.',
      'Find the .map file inside charts. Save its contents in coordinates.txt.',
      'mkdir -p charts/{north,south}/{near,far}; echo ' +
        key +
        ' > charts/' +
        pick(['north', 'south'], 12) +
        '/' +
        pick(['near', 'far'], 16) +
        '/' +
        file +
        '.map; touch charts/{north,south}/near/notes',
      'Start at charts with find.',
      'The -name pattern needs quotes so Bash leaves it intact.',
      'find charts -name "*.map" -exec cat {} + > coordinates.txt',
      '[[ $(cat coordinates.txt) == ' + key + ' ]]',
    ],
    [
      'Fix the manifest',
      'Editors and command-line filters can both update text.',
      'In manifest.txt, change offline to online. Keep the station name.',
      'echo "' + file + ' offline" > manifest.txt',
      'Open the file in Nano.',
      'In Nano press Ctrl+O, Enter, then Ctrl+X.',
      'sed -i s/offline/online/ manifest.txt',
      '[[ $(cat manifest.txt) == "' + file + ' online" ]]',
    ],
    [
      'Count the signals',
      'A pipe passes output to the next command. Use grep to filter and wc to count.',
      'Count the lines starting with WARN in radio.log. Save only the number in count.txt.',
      'for i in {1..' +
        amount +
        '}; do echo "OK $i"; echo "WARN ' +
        place +
        ' $i"; done > radio.log; echo "OK WARN cleared" >> radio.log',
      'Read radio.log and look at the beginning of each line.',
      'The pattern ^WARN matches only at the start. Pipe those matches to wc -l.',
      'grep "^WARN" radio.log | wc -l > count.txt',
      '[[ $(tr -d "[:space:]" < count.txt) == ' + amount + ' ]]',
    ],
    [
      'Private notes',
      'File permissions control access for the owner, group and everyone else.',
      'Give only the owner read and write access to ' + file + '.txt. No one should have execute access.',
      'echo ' + key + ' > ' + file + '.txt; chmod 644 ' + file + '.txt',
      'Use ls -l to inspect the mode.',
      'Read is 4, write is 2, execute is 1. Combine them for each class.',
      'chmod 600 ' + file + '.txt',
      '[[ $(stat -c %a ' + file + '.txt) == 600 && $(cat ' + file + '.txt) == ' + key + ' ]]',
    ],
    [
      'Background work',
      'A trailing & runs a command in the background. wait pauses the shell until it finishes.',
      'Run the clock script with Bash. Save its completed output in time.txt.',
      'echo "sleep 1; echo ' + file + '-done" > clock',
      'Run bash clock to see its output.',
      'Redirect before the ampersand, then wait for the job.',
      'bash clock > time.txt &\nwait',
      '[[ $(cat time.txt) == ' + file + '-done ]]',
    ],
    [
      'Pack a capsule',
      'An archive combines files. gzip compresses the contents.',
      'Save the payload folder as cargo.tar.gz. Include the folder itself.',
      'mkdir payload; echo ' + key + ' > payload/' + file,
      'tar accepts a list of options followed by input files.',
      'Use c for create, z for gzip and f before the archive name.',
      'tar -czf cargo.tar.gz payload',
      '[[ $(tar -xOzf cargo.tar.gz payload/' + file + ') == ' + key + ' ]]',
    ],
    [
      'Write a script',
      'A Bash script is a text file containing commands. $1 refers to its first argument.',
      'Create greet.sh that prints Hello followed by a space and its first argument. Try it with ' +
        place +
        '.',
      '',
      'Quote "$1" to keep spaces intact.',
      'Save echo "Hello $1" in the script, then run it using bash.',
      'echo \'echo "Hello $1"\' > greet.sh\nbash greet.sh ' + place,
      '[[ $(timeout 3 bash greet.sh ' +
        place +
        ') == "Hello ' +
        place +
        '" && $(timeout 3 bash greet.sh ' +
        key +
        ') == "Hello ' +
        key +
        '" ]]',
    ],
    [
      'Review a change',
      'A unified diff records exactly which lines changed between two versions of a file.',
      'Compare v1 and v2 with a unified diff. Save it as update.patch.',
      'echo ' + file + ' > v1; echo ' + file + '-final > v2',
      'Use diff before trying to change a file.',
      'The -u option produces a unified diff. Exit status 1 means the files differ.',
      'diff -u v1 v2 > update.patch',
      'grep -qx -- "-' + file + '" update.patch && grep -qx -- "+' + file + '-final" update.patch',
    ],
    [
      'Read a service log',
      'Local web servers can listen on the loopback address. Service logs often include a port after a colon.',
      'Extract the port for ' + place + ' from services.txt and save just its number in port.txt.',
      'printf "monitor 127.0.0.1:3000\\n' + place + ' 127.0.0.1:' + port + '\\n" > services.txt',
      'Use grep to isolate the service.',
      'Use cut with a colon delimiter and take the second field.',
      'grep "^' + place + ' " services.txt | cut -d: -f2 > port.txt',
      '[[ $(cat port.txt) == ' + port + ' ]]',
    ],
  ]
  const [title, description, goal, setup, hint, more, solution, check] =
    index % 5 === 0
      ? levels[index / 5]
      : additional({ key, place, file, amount, port })[Math.floor(index / 5)][(index % 5) - 1]
  return { title, description, goal, setup, hint, more, solution, check, folder, dir, id, index }
}

export const library = [
  ['pwd', 'Print the working directory', '-P follows physical paths', 'pwd', 1],
  ['ls', 'List files and directories', '-a includes hidden files · -l shows permissions', 'ls -la', 1],
  [
    'cd',
    'Change the working directory',
    '.. goes up one level · - returns to the last directory',
    'cd ~/examples',
    1,
  ],
  ['echo', 'Print a line of text', '-n omits the final newline', 'echo "Hello, Linux"', 0],
  ['cat', 'Read and concatenate files', '-n adds line numbers', 'cat -n ~/Welcome.txt', 1],
  ['head', 'Read the beginning of a file', '-n selects the number of lines', 'head -n 3 ~/Welcome.txt', 4],
  ['tail', 'Read the end of a file', '-f follows new lines', 'tail -n 2 ~/Welcome.txt', 4],
  ['touch', 'Create a file or update its time', '-c skips missing files', 'touch draft.txt', 2],
  ['mkdir', 'Create directories', '-p makes missing parents', 'mkdir -p notes/today', 2],
  [
    'cp',
    'Copy files or folders',
    '-r includes subdirectories · -i asks before replacing',
    'cp -i ~/Welcome.txt notes.txt',
    2,
  ],
  ['mv', 'Move or rename a file', '-i asks before replacing', 'mv -i notes.txt draft.txt', 2],
  [
    'find',
    'Search a directory tree',
    '-type f matches files · -name matches patterns',
    'find ~/examples -name "*.py"',
    3,
  ],
  [
    'grep',
    'Find matching lines',
    '-i ignores case · -n adds line numbers · -c counts',
    'grep -in "browser" ~/Welcome.txt',
    5,
  ],
  ['wc', 'Count lines, words or bytes', '-l counts lines · -w counts words', 'wc -l ~/Welcome.txt', 5],
  ['sort', 'Order lines of text', '-n sorts numbers · -r reverses the order', 'ls ~/examples | sort -r', 5],
  [
    'cut',
    'Extract fields from a line',
    '-d selects a delimiter · -f selects fields',
    'cut -d: -f1 /etc/passwd | head',
    11,
  ],
  ['sed', 'Transform streams of text', '-n suppresses automatic printing', 'sed -n 1,3p ~/Welcome.txt', 4],
  ['awk', 'Process text by field', '-F sets a field separator', "awk -F: '{print $1}' /etc/passwd | head", 5],
  ['nano', 'Edit a file interactively', 'Ctrl+O saves · Ctrl+X exits', 'nano ~/Welcome.txt', 4],
  ['vim', 'Edit text using modes', 'i enters insert mode · Esc then :q exits', 'vim ~/Welcome.txt', 4],
  ['chmod', 'Change access permissions', 'u+x grants the owner execute permission', 'chmod u+x greet.sh', 6],
  ['stat', 'Inspect file metadata', '-c specifies the output format', 'stat -c "%a %n" ~/Welcome.txt', 6],
  ['jobs', 'List jobs in the current shell', '-l includes process IDs', 'jobs -l', 7],
  [
    'tar',
    'Bundle and extract files',
    '-c creates · -x extracts · -t lists · -f sets the filename',
    'tar -czf sample.tar.gz ~/examples/c',
    8,
  ],
  ['bash', 'Run shell commands and scripts', '-n checks syntax · -x traces execution', 'bash --version', 9],
  ['diff', 'Compare two files', '-u produces a unified patch', 'diff -u v1 v2', 10],
  [
    'curl',
    'Make a web request',
    '-I requests headers · -sS shows only errors',
    'curl -I http://127.0.0.1:8000',
    11,
  ],
  [
    'python3',
    'Run Python code',
    '-c runs a string · -m runs a module',
    'python3 -c "print(sum(range(11)))"',
    9,
  ],
  [
    'gcc',
    'Compile C source code',
    '-o names the output · -Wall enables common warnings',
    'gcc ~/examples/c/helloworld.c -o hello && ./hello',
    9,
  ],
  ['help', 'Read documentation for a Bash builtin', '-s prints usage only', 'help cd', 0],
]
  .map(([name, meaning, flags, example, lesson]) => ({ name, meaning, flags, example, lesson: lesson * 5 }))
  .sort((a, b) => a.name.localeCompare(b.name))
