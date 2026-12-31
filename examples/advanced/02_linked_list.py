class Node:
    def __init__(self, value):
        self.value = value
        self.next = None


head = Node(1)
head.next = Node(2)
head.next.next = Node(3)

current = head
while current is not None:
    print(current.value)
    current = current.next
