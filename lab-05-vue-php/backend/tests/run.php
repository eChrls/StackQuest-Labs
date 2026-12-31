<?php
// Focused checks for the backend tickets. Each check gets its own database, so one ticket
// never changes the result of another. IDs match the tickets in the Lab README.
require __DIR__.'/../app/Services/TaskService.php';

use App\Services\TaskService;

$failures = 0;
$cases = [];
// Optional: --only=<regex> runs some checks and --junit=<file> also writes a JUnit report.
$options = getopt('', ['only:', 'junit:']);

function check(string $name, callable $run): void
{
    global $failures, $cases, $options;
    if (isset($options['only']) && !preg_match('/'.$options['only'].'/', $name)) {
        return;
    }
    $db = new PDO('sqlite::memory:', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $db->exec(<<<'SQL'
        CREATE TABLE customers(id INTEGER PRIMARY KEY, email TEXT, active INTEGER);
        CREATE TABLE tasks(id INTEGER PRIMARY KEY, customer_id INTEGER, title TEXT, status TEXT, note TEXT);
        INSERT INTO customers VALUES (1,'active@example.test',1),(2,'inactive@example.test',0);
        INSERT INTO tasks VALUES
            (1,1,'A','OPEN',NULL),
            (2,1,'B','DONE','done'),
            (3,2,'C','OPEN',NULL),
            (4,1,'D','OPEN','call first');
        SQL);
    try {
        $problem = $run(new TaskService($db), $db);
    } catch (Throwable $e) {
        $problem = 'unexpected '.get_class($e).': '.$e->getMessage();
    }
    $xml = fn (string $text) => htmlspecialchars($text, ENT_XML1 | ENT_QUOTES);
    $cases[] = '<testcase name="'.$xml($name).'">'.($problem === null ? '' : '<failure message="'.$xml($problem).'"/>').'</testcase>';
    echo ($problem === null ? 'PASS ' : 'FAIL ').$name.($problem === null ? '' : " -> $problem")."\n";
    if ($problem !== null) {
        $failures++;
    }
}

function same(string $what, mixed $expected, mixed $actual): ?string
{
    return $expected === $actual ? null : "$what: expected ".json_encode($expected).', got '.json_encode($actual);
}

function errorOf(callable $action): ?string
{
    try {
        $action();
        return null;
    } catch (Throwable $e) {
        return $e->getMessage();
    }
}

function statusOf(PDO $db, int $id): string
{
    return $db->query("SELECT status FROM tasks WHERE id=$id")->fetchColumn();
}

check('Guard: a blank title is rejected and a valid one is stored', function (TaskService $s, PDO $db) {
    return same('error for a blank title', 'Title required', errorOf(fn () => $s->create(1, "  \t ")))
        ?? same('stored title', 'E', $s->create(1, ' E ')['title'])
        ?? same('number of tasks', 5, (int) $db->query('SELECT COUNT(*) FROM tasks')->fetchColumn());
});

check('Guard: an active customer completes their own task', function (TaskService $s, PDO $db) {
    return same('error', null, errorOf(fn () => $s->complete(1, 1)))
        ?? same('task status', 'DONE', statusOf($db, 1));
});

check("Guard: another customer's task cannot be completed", function (TaskService $s, PDO $db) {
    return same('error', 'Forbidden', errorOf(fn () => $s->complete(1, 99)))
        ?? same('task status', 'OPEN', statusOf($db, 1));
});

check('E3: a null note stays null', function (TaskService $s) {
    $notes = array_column($s->listOpen(1), 'note', 'id');
    return same('task 1 is listed', true, array_key_exists(1, $notes))
        ?? same('note of task 1', null, $notes[1]);
});

check('I1: the open-task query returns only OPEN tasks', function (TaskService $s) {
    return same('task ids of customer 1', [1, 4], array_map('intval', array_column($s->listOpen(1), 'id')))
        ?? same('task ids of customer 2', [3], array_map('intval', array_column($s->listOpen(2), 'id')));
});

check('I2: an inactive customer cannot complete a task', function (TaskService $s, PDO $db) {
    return same('error', 'Forbidden', errorOf(fn () => $s->complete(3, 2)))
        ?? same('task status', 'OPEN', statusOf($db, 3))
        ?? same('transaction left open', false, $db->inTransaction());
});

if (isset($options['junit'])) {
    @mkdir(dirname($options['junit']), 0777, true);
    file_put_contents($options['junit'], "<testsuite>\n".implode("\n", $cases)."\n</testsuite>\n");
}

exit($failures);
