<?php

require __DIR__.'/../vendor/autoload.php';

use App\Services\TaskService;

$pdo = new PDO(
    'mysql:host='.($_ENV['DB_HOST'] ?? 'mysql').';dbname='.($_ENV['DB_DATABASE'] ?? 'lab5'),
    $_ENV['DB_USERNAME'] ?? 'lab5',
    $_ENV['DB_PASSWORD'] ?? 'lab5_dev',
    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]
);

$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$method = $_SERVER['REQUEST_METHOD'];
$customer = (int) ($_GET['customer'] ?? 1);

header('Content-Type: application/json');

if ($path === '/health' || isset($_GET['health'])) {
    echo json_encode(['status' => 'ok']);
    exit;
}

$pdo->exec(file_get_contents(__DIR__.'/../database/schema.sql'));

try {
    $service = new TaskService($pdo);
    if ($path === '/api/tasks' && $method === 'GET') {
        echo json_encode($service->listOpen($customer));
    } elseif ($path === '/api/tasks' && $method === 'POST') {
        $body = json_decode(file_get_contents('php://input'), true);
        $title = is_array($body) ? ($body['title'] ?? '') : '';
        echo json_encode($service->create($customer, is_string($title) ? $title : ''));
    } elseif (preg_match('#^/api/tasks/(\d+)/complete$#', $path, $match) && $method === 'POST') {
        echo json_encode($service->complete((int) $match[1], $customer));
    } else {
        http_response_code(404);
        echo json_encode(['error' => 'not found']);
    }
} catch (Throwable $e) {
    http_response_code($e->getMessage() === 'Forbidden' ? 403 : 422);
    echo json_encode(['error' => $e->getMessage()]);
}
