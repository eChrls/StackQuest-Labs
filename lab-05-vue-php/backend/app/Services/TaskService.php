<?php

namespace App\Services;

use PDO;
use RuntimeException;

class TaskService
{
    public function __construct(private PDO $db)
    {
    }

    public function listOpen(int $customer): array
    {
        $query = $this->db->prepare("SELECT * FROM tasks WHERE customer_id=? AND status <> 'CLOSED' ORDER BY id");
        $query->execute([$customer]);

        return array_map(function ($row) {
            if ($row['note'] === null) {
                $row['note'] = '';
            }
            return $row;
        }, $query->fetchAll(PDO::FETCH_ASSOC));
    }

    public function create(int $customer, string $title): array
    {
        $title = trim($title);
        if ($title === '') {
            throw new RuntimeException('Title required');
        }
        $query = $this->db->prepare("INSERT INTO tasks (customer_id,title,status) VALUES (?,?,'OPEN')");
        $query->execute([$customer, $title]);

        return ['id' => (int) $this->db->lastInsertId(), 'customer_id' => $customer, 'title' => $title, 'status' => 'OPEN', 'note' => null];
    }

    public function complete(int $id, int $customer): array
    {
        $this->db->beginTransaction();
        $query = $this->db->prepare('SELECT t.*, c.active FROM tasks t JOIN customers c ON c.id=t.customer_id WHERE t.id=?');
        $query->execute([$id]);
        $row = $query->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            throw new RuntimeException('Not found');
        }
        if ($row['customer_id'] != $customer) {
            throw new RuntimeException('Forbidden');
        }
        $update = $this->db->prepare("UPDATE tasks SET status='DONE' WHERE id=?");
        $update->execute([$id]);
        $this->db->commit();

        return $row;
    }
}
