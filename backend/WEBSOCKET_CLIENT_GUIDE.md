# 🚀 Care Circle WebSocket Chat - Quick Start Guide

## Connection Setup

### Frontend (React/Next.js)

```typescript
import { io, Socket } from 'socket.io-client';

// Create WebSocket connection
const socket: Socket = io('http://localhost:4000', {
  namespace: '/care-circle',
  transports: ['websocket', 'polling'],
  auth: {
    token: 'Bearer YOUR_JWT_TOKEN_HERE'
  },
  reconnection: true,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
  reconnectionAttempts: 5
});

// Listen for connection
socket.on('connect', () => {
  console.log('Connected to care circle chat');
});

// Listen for errors
socket.on('error', (error) => {
  console.error('WebSocket error:', error);
});

socket.on('connect_error', (error) => {
  console.error('Connection error:', error);
});
```

---

## Core Events

### 1. Join a Profile's Chat
```typescript
// Emit event
socket.emit('joinProfile', 
  { profileId: 'profile-uuid' },
  (response) => {
    if (response.success) {
      console.log('Active users:', response.activeUsers);
      console.log('Recent messages:', response.messages);
    } else {
      console.error('Failed to join:', response.error);
    }
  }
);

// Listen for messages
socket.on('messageReceived', (message) => {
  console.log('New message:', message);
  // message = {
  //   id: string,
  //   profileId: string,
  //   userId: string,
  //   userName: string,
  //   content: string,
  //   depth: number,
  //   parentId?: string,
  //   isDeleted: boolean,
  //   createdAt: Date,
  //   updatedAt: Date
  // }
});
```

### 2. Send a Message
```typescript
socket.emit('sendMessage',
  {
    profileId: 'profile-uuid',
    content: 'Hello, everyone!',
    parentId: null  // null for main message, or message-uuid for reply
  },
  (response) => {
    if (response.success) {
      console.log('Message sent:', response.data);
    } else {
      console.error('Failed to send:', response.error);
    }
  }
);

// Listen for broadcast
socket.on('messageReceived', (message) => {
  if (message.id === sentMessageId) {
    // Your message was delivered
  }
});
```

### 3. Edit a Message
```typescript
socket.emit('updateMessage',
  {
    noteId: 'message-uuid',
    content: 'Updated message content'
  },
  (response) => {
    if (response.success) {
      console.log('Message updated');
    } else {
      console.error('Update failed:', response.error);
    }
  }
);

// Listen for updates
socket.on('messageUpdated', (message) => {
  console.log('Message was updated:', message);
});
```

### 4. Delete a Message
```typescript
socket.emit('deleteMessage',
  { noteId: 'message-uuid' },
  (response) => {
    if (response.success) {
      console.log('Message deleted');
    } else {
      console.error('Delete failed:', response.error);
    }
  }
);

// Listen for deletions
socket.on('messageDeleted', (message) => {
  console.log('Message was deleted:', message);
  // content will be '[This message was deleted]'
});
```

### 5. Typing Indicator
```typescript
// User is typing
socket.emit('userTyping', {
  profileId: 'profile-uuid',
  typingAt: new Date().toISOString()
});

// Auto-clears after 3 seconds on server

// Listen for typing
socket.on('userTyping', (data) => {
  console.log(`${data.userName} is typing...`);
});

socket.on('userStoppedTyping', (data) => {
  console.log(`${data.userName} stopped typing`);
});
```

### 6. Get Active Users
```typescript
socket.emit('getActiveUsers',
  { profileId: 'profile-uuid' },
  (response) => {
    if (response.success) {
      console.log('Active users:', response.activeUsers);
      // activeUsers = [
      //   { userId: string, userName: string, socketId: string }
      // ]
    } else {
      console.error('Failed to fetch users:', response.error);
    }
  }
);

// Listen for user presence events
socket.on('userOnline', (data) => {
  console.log(`${data.userName} came online`);
});

socket.on('userOffline', (data) => {
  console.log(`${data.userName} went offline`);
});
```

---

## Advanced Usage

### Threading (Replies)

```typescript
// Send a reply to a message
socket.emit('sendMessage',
  {
    profileId: 'profile-uuid',
    content: 'This is a reply',
    parentId: 'parent-message-uuid'  // Thread to another message
  },
  (response) => {
    if (response.success) {
      console.log('Reply sent');
      console.log('Message depth:', response.data.depth); // Will be 1
      console.log('Parent ID:', response.data.parentId);
    }
  }
);

// Get all replies to a message
socket.emit('getThreadedMessages',
  { parentId: 'message-uuid' },
  (response) => {
    if (response.success) {
      console.log('Thread replies:', response.messages);
    }
  }
);

// Note: Max thread depth is 6 levels
// Attempting to reply deeper will fail with "Message nesting too deep"
```

### Message History

```typescript
// Get recent messages when joining profile
socket.emit('joinProfile',
  { profileId: 'profile-uuid' },
  (response) => {
    if (response.success) {
      // response.messages contains last 50 messages
      const messages = response.messages;
      messages.forEach(msg => {
        console.log(`${msg.userName}: ${msg.content}`);
      });
    }
  }
);
```

### Error Handling

```typescript
// Listen for all WebSocket errors
socket.on('error', (error) => {
  // error = {
  //   error: string (error type),
  //   message: string (error description),
  //   code: string (error code),
  //   timestamp: ISO string
  // }
  
  console.error('WebSocket Error:', error.message);
});

// Specific error handling in callbacks
socket.emit('sendMessage', data, (response) => {
  if (!response.success) {
    // Possible errors:
    // - "Access denied to this profile" (ForbiddenException)
    // - "Profile not found" (NotFoundException)
    // - "Message cannot be empty" (BadRequestException)
    // - "Message nesting too deep (max 6 levels)" (BadRequestException)
    console.error('API Error:', response.error);
  }
});
```

### Disconnection & Reconnection

```typescript
// Handle disconnection
socket.on('disconnect', (reason) => {
  console.log('Disconnected:', reason);
  // Reasons: "io server disconnect", "io client namespace disconnect", etc.
});

// Handle reconnection
socket.on('reconnect', (attemptNumber) => {
  console.log('Reconnected after', attemptNumber, 'attempts');
  
  // Re-join profile after reconnect
  socket.emit('joinProfile', { profileId: currentProfileId });
});

// Manual disconnect
socket.disconnect();

// Manual reconnect
socket.connect();
```

---

## React Hook Example

```typescript
import { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';

export function useCareCircleChat(profileId: string, token: string) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [messages, setMessages] = useState([]);
  const [activeUsers, setActiveUsers] = useState([]);
  const [typingUsers, setTypingUsers] = useState(new Set());

  useEffect(() => {
    // Create socket connection
    const newSocket = io('http://localhost:4000', {
      namespace: '/care-circle',
      auth: { token }
    });

    newSocket.on('connect', () => {
      // Join profile
      newSocket.emit('joinProfile',
        { profileId },
        (response) => {
          if (response.success) {
            setMessages(response.messages);
            setActiveUsers(response.activeUsers);
          }
        }
      );
    });

    // Listen for incoming messages
    newSocket.on('messageReceived', (message) => {
      setMessages(prev => [...prev, message]);
    });

    // Listen for message updates
    newSocket.on('messageUpdated', (message) => {
      setMessages(prev =>
        prev.map(m => m.id === message.id ? message : m)
      );
    });

    // Listen for message deletions
    newSocket.on('messageDeleted', (message) => {
      setMessages(prev =>
        prev.map(m => m.id === message.id ? message : m)
      );
    });

    // Listen for typing indicators
    newSocket.on('userTyping', (data) => {
      setTypingUsers(prev => new Set([...prev, data.userId]));
    });

    newSocket.on('userStoppedTyping', (data) => {
      setTypingUsers(prev => {
        const updated = new Set(prev);
        updated.delete(data.userId);
        return updated;
      });
    });

    // Listen for presence changes
    newSocket.on('userOnline', (data) => {
      setActiveUsers(prev => [...prev, data]);
    });

    newSocket.on('userOffline', (data) => {
      setActiveUsers(prev =>
        prev.filter(u => u.userId !== data.userId)
      );
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [profileId, token]);

  const sendMessage = (content: string, parentId?: string) => {
    socket?.emit('sendMessage',
      { profileId, content, parentId },
      (response) => {
        if (!response.success) {
          console.error('Failed to send message:', response.error);
        }
      }
    );
  };

  const editMessage = (noteId: string, content: string) => {
    socket?.emit('updateMessage',
      { noteId, content },
      (response) => {
        if (!response.success) {
          console.error('Failed to update message:', response.error);
        }
      }
    );
  };

  const deleteMessage = (noteId: string) => {
    socket?.emit('deleteMessage',
      { noteId },
      (response) => {
        if (!response.success) {
          console.error('Failed to delete message:', response.error);
        }
      }
    );
  };

  const notifyTyping = () => {
    socket?.emit('userTyping', {
      profileId,
      typingAt: new Date().toISOString()
    });
  };

  return {
    messages,
    activeUsers,
    typingUsers,
    sendMessage,
    editMessage,
    deleteMessage,
    notifyTyping,
    isConnected: socket?.connected || false
  };
}
```

---

## API Response Formats

### Success Response
```json
{
  "success": true,
  "data": {
    "id": "message-uuid",
    "profileId": "profile-uuid",
    "userId": "user-uuid",
    "userName": "John Doe",
    "content": "Message content",
    "depth": 0,
    "parentId": null,
    "isDeleted": false,
    "createdAt": "2026-06-17T20:58:00Z",
    "updatedAt": "2026-06-17T20:58:00Z"
  }
}
```

### Error Response
```json
{
  "success": false,
  "error": "ForbiddenException",
  "message": "Access denied to this profile",
  "code": "FORBIDDEN"
}
```

---

## Performance Tips

1. **Debounce Typing Indicator** - Wait 500ms before emitting `userTyping`
2. **Batch Message Updates** - Load history once on join, then incremental updates
3. **Clear Old Messages** - Keep only last 100 messages in UI state
4. **Unsubscribe on Unmount** - Always call `socket.off()` or return cleanup
5. **Use Message Keys** - Set React key to `message.id` for efficient re-renders

---

## Troubleshooting

| Issue | Cause | Solution |
|-------|-------|----------|
| "Authentication failed" | Invalid/expired token | Refresh JWT token and reconnect |
| "Access denied" | Not a profile member | Verify user is added to profile |
| "Cannot edit message" | Not author & not admin | Only authors or admins can edit |
| "Message too long" | Content exceeds 1000 chars | Reduce message length |
| "Nesting too deep" | Reply depth > 6 levels | Keep thread depth ≤ 6 |
| Disconnect/reconnect spam | Network unstable | Check internet connection |
| Messages not appearing | User not in room | Call `joinProfile` first |

---

## Best Practices

✅ Always provide JWT token in auth  
✅ Handle both `success` and `error` in callbacks  
✅ Debounce typing indicators (500ms)  
✅ Store messages in state, not in component props  
✅ Clean up socket listeners on component unmount  
✅ Handle reconnection by re-joining profiles  
✅ Validate content length before sending (max 1000)  
✅ Show soft-deleted messages with strikethrough/gray text  
✅ Implement optimistic UI updates  
✅ Use unique keys for message lists  

---

## Server Status

**Server**: localhost:4000 ✅ RUNNING  
**Database**: AWS RDS PostgreSQL ✅ CONNECTED  
**WebSocket Namespace**: /care-circle ✅ ACTIVE  
**Status**: Production Ready ✅

For more info, see IMPLEMENTATION_VERIFICATION.md
