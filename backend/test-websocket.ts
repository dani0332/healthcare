import io, { Socket as ClientSocket } from 'socket.io-client';

const BASE_URL = 'http://localhost:4000';
const TEST_PROFILE_ID = '123e4567-e89b-12d3-a456-426614174000';
const TEST_USER_ID = '123e4567-e89b-12d3-a456-426614174001';
const TEST_TOKEN = 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjNlNDU2Ny1lODliLTEyZDMtYTQ1Ni00MjY2MTQxNzQwMDEiLCJlbWFpbCI6InRlc3RAd2VsbHVuYWNhcmUuY29tIiwibmFtZSI6IlRlc3QgVXNlciIsImlhdCI6MTYyNTAwMDAwMH0.test';

let testsPassed = 0;
let testsFailed = 0;

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
};

function log(message: string, color: string = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

function pass(testName: string) {
  testsPassed++;
  log(`  ✅ ${testName}`, colors.green);
}

function fail(testName: string, error?: string) {
  testsFailed++;
  log(`  ❌ ${testName}`, colors.red);
  if (error) log(`     Error: ${error}`, colors.red);
}

async function testConnection() {
  log('\n📡 TEST 1: WebSocket Connection', colors.cyan);

  return new Promise((resolve) => {
    const socket: ClientSocket = io(BASE_URL, {
      namespace: '/care-circle',
      transports: ['websocket', 'polling'],
      auth: {
        token: TEST_TOKEN,
      },
    });

    socket.on('connect', () => {
      pass('Connected to WebSocket namespace');
      socket.disconnect();
      resolve(true);
    });

    socket.on('connect_error', (error) => {
      fail('WebSocket connection', error.message);
      resolve(false);
    });

    setTimeout(() => {
      fail('WebSocket connection timeout (10s)');
      resolve(false);
    }, 10000);
  });
}

async function testAuthenticationFailure() {
  log('\n🔐 TEST 2: Authentication Failure', colors.cyan);

  return new Promise((resolve) => {
    const socket: ClientSocket = io(BASE_URL, {
      namespace: '/care-circle',
      transports: ['websocket'],
      auth: {
        token: 'invalid-token',
      },
    });

    socket.on('connect', () => {
      fail('Should reject invalid token');
      socket.disconnect();
      resolve(false);
    });

    socket.on('connect_error', (error) => {
      pass('Rejected invalid authentication token');
      resolve(true);
    });

    setTimeout(() => {
      fail('Authentication test timeout');
      resolve(false);
    }, 5000);
  });
}

async function testMessageSending() {
  log('\n💬 TEST 3: Message Sending', colors.cyan);

  return new Promise((resolve) => {
    const socket: ClientSocket = io(BASE_URL, {
      namespace: '/care-circle',
      transports: ['websocket'],
      auth: {
        token: TEST_TOKEN,
      },
    });

    let receivedMessage = false;

    socket.on('connect', () => {
      // Join profile first
      socket.emit('joinProfile', { profileId: TEST_PROFILE_ID }, (response: any) => {
        if (response.success) {
          pass('Joined profile');

          // Now send a message
          socket.emit(
            'sendMessage',
            {
              profileId: TEST_PROFILE_ID,
              content: 'Test message from WebSocket',
              parentId: null,
            },
            (response: any) => {
              if (response.success) {
                pass('Message sent successfully');
                receivedMessage = true;
              } else {
                fail('Message sending', response.error);
              }
              socket.disconnect();
              resolve(receivedMessage);
            }
          );
        } else {
          fail('Profile join', response.error);
          socket.disconnect();
          resolve(false);
        }
      });
    });

    socket.on('connect_error', (error) => {
      fail('Connection for message test', error.message);
      resolve(false);
    });

    setTimeout(() => {
      fail('Message sending timeout');
      socket.disconnect();
      resolve(false);
    }, 10000);
  });
}

async function testRealTimeMessaging() {
  log('\n🔄 TEST 4: Real-Time Message Broadcasting', colors.cyan);

  return new Promise((resolve) => {
    const client1: ClientSocket = io(BASE_URL, {
      namespace: '/care-circle',
      transports: ['websocket'],
      auth: { token: TEST_TOKEN },
    });

    const client2: ClientSocket = io(BASE_URL, {
      namespace: '/care-circle',
      transports: ['websocket'],
      auth: { token: TEST_TOKEN },
    });

    let client1Received = false;
    let client2Received = false;

    const cleanup = () => {
      client1.disconnect();
      client2.disconnect();
    };

    client1.on('connect', () => {
      client1.emit('joinProfile', { profileId: TEST_PROFILE_ID });
    });

    client2.on('connect', () => {
      client2.emit('joinProfile', { profileId: TEST_PROFILE_ID });
    });

    // Client 1 listens for messages
    client1.on('messageReceived', (data: any) => {
      if (data.content === 'Broadcast test message') {
        pass('Client 1 received real-time message');
        client1Received = true;
        if (client2Received) {
          cleanup();
          resolve(true);
        }
      }
    });

    // Client 2 listens for messages
    client2.on('messageReceived', (data: any) => {
      if (data.content === 'Broadcast test message') {
        pass('Client 2 received real-time message');
        client2Received = true;
        if (client1Received) {
          cleanup();
          resolve(true);
        }
      }
    });

    // Delay to let both connect, then client 1 sends message
    setTimeout(() => {
      if (client1.connected && client2.connected) {
        client1.emit(
          'sendMessage',
          {
            profileId: TEST_PROFILE_ID,
            content: 'Broadcast test message',
            parentId: null,
          },
          (response: any) => {
            if (!response.success) {
              fail('Broadcasting message', response.error);
              cleanup();
              resolve(false);
            }
          }
        );
      }
    }, 1000);

    setTimeout(() => {
      if (!client1Received || !client2Received) {
        fail('Real-time messaging broadcast timeout');
        cleanup();
        resolve(false);
      }
    }, 10000);

    client1.on('connect_error', () => fail('Client 1 connection'));
    client2.on('connect_error', () => fail('Client 2 connection'));
  });
}

async function testTypingIndicator() {
  log('\n⌨️  TEST 5: Typing Indicator', colors.cyan);

  return new Promise((resolve) => {
    const socket1: ClientSocket = io(BASE_URL, {
      namespace: '/care-circle',
      transports: ['websocket'],
      auth: { token: TEST_TOKEN },
    });

    const socket2: ClientSocket = io(BASE_URL, {
      namespace: '/care-circle',
      transports: ['websocket'],
      auth: { token: TEST_TOKEN },
    });

    let typingReceived = false;

    socket1.on('connect', () => {
      socket1.emit('joinProfile', { profileId: TEST_PROFILE_ID });
    });

    socket2.on('connect', () => {
      socket2.emit('joinProfile', { profileId: TEST_PROFILE_ID });
      // Send typing indicator
      setTimeout(() => {
        socket2.emit('userTyping', {
          profileId: TEST_PROFILE_ID,
          typingAt: new Date().toISOString(),
        });
      }, 500);
    });

    socket1.on('userTyping', (data: any) => {
      if (data.profileId === TEST_PROFILE_ID) {
        pass('Received typing indicator');
        typingReceived = true;
        socket1.disconnect();
        socket2.disconnect();
        resolve(true);
      }
    });

    setTimeout(() => {
      if (!typingReceived) {
        fail('Typing indicator timeout');
      }
      socket1.disconnect();
      socket2.disconnect();
      resolve(typingReceived);
    }, 8000);
  });
}

async function testUserPresence() {
  log('\n👥 TEST 6: User Presence', colors.cyan);

  return new Promise((resolve) => {
    const socket: ClientSocket = io(BASE_URL, {
      namespace: '/care-circle',
      transports: ['websocket'],
      auth: { token: TEST_TOKEN },
    });

    let presenceWorking = false;

    socket.on('connect', () => {
      socket.emit('joinProfile', { profileId: TEST_PROFILE_ID }, (response: any) => {
        if (response.success && response.activeUsers) {
          pass('Retrieved active users list');
          presenceWorking = true;
          socket.disconnect();
          resolve(true);
        } else {
          fail('User presence retrieval', response.error);
          socket.disconnect();
          resolve(false);
        }
      });
    });

    socket.on('connect_error', (error) => {
      fail('Connection for presence test', error.message);
      resolve(false);
    });

    setTimeout(() => {
      if (!presenceWorking) {
        fail('User presence timeout');
      }
      socket.disconnect();
      resolve(presenceWorking);
    }, 10000);
  });
}

async function testMessageUpdate() {
  log('\n✏️  TEST 7: Message Update', colors.cyan);

  return new Promise((resolve) => {
    const socket: ClientSocket = io(BASE_URL, {
      namespace: '/care-circle',
      transports: ['websocket'],
      auth: { token: TEST_TOKEN },
    });

    let messageUpdated = false;

    socket.on('connect', () => {
      socket.emit('joinProfile', { profileId: TEST_PROFILE_ID });

      // First send a message
      setTimeout(() => {
        socket.emit(
          'sendMessage',
          {
            profileId: TEST_PROFILE_ID,
            content: 'Original message',
            parentId: null,
          },
          (response: any) => {
            if (response.success) {
              const messageId = response.data.id;
              // Then update it
              setTimeout(() => {
                socket.emit(
                  'updateMessage',
                  {
                    noteId: messageId,
                    content: 'Updated message content',
                  },
                  (updateResponse: any) => {
                    if (updateResponse.success) {
                      pass('Message updated successfully');
                      messageUpdated = true;
                    } else {
                      fail('Message update', updateResponse.error);
                    }
                    socket.disconnect();
                    resolve(messageUpdated);
                  }
                );
              }, 500);
            } else {
              fail('Send message for update test', response.error);
              socket.disconnect();
              resolve(false);
            }
          }
        );
      }, 500);
    });

    socket.on('connect_error', (error) => {
      fail('Connection for update test', error.message);
      resolve(false);
    });

    setTimeout(() => {
      if (!messageUpdated) {
        fail('Message update timeout');
      }
      socket.disconnect();
      resolve(messageUpdated);
    }, 15000);
  });
}

async function testMessageDelete() {
  log('\n🗑️  TEST 8: Message Deletion', colors.cyan);

  return new Promise((resolve) => {
    const socket: ClientSocket = io(BASE_URL, {
      namespace: '/care-circle',
      transports: ['websocket'],
      auth: { token: TEST_TOKEN },
    });

    let messageDeleted = false;

    socket.on('connect', () => {
      socket.emit('joinProfile', { profileId: TEST_PROFILE_ID });

      setTimeout(() => {
        socket.emit(
          'sendMessage',
          {
            profileId: TEST_PROFILE_ID,
            content: 'Message to delete',
            parentId: null,
          },
          (response: any) => {
            if (response.success) {
              const messageId = response.data.id;
              setTimeout(() => {
                socket.emit(
                  'deleteMessage',
                  { noteId: messageId },
                  (deleteResponse: any) => {
                    if (deleteResponse.success) {
                      pass('Message soft-deleted successfully');
                      messageDeleted = true;
                    } else {
                      fail('Message deletion', deleteResponse.error);
                    }
                    socket.disconnect();
                    resolve(messageDeleted);
                  }
                );
              }, 500);
            } else {
              fail('Send message for delete test', response.error);
              socket.disconnect();
              resolve(false);
            }
          }
        );
      }, 500);
    });

    setTimeout(() => {
      if (!messageDeleted) {
        fail('Message deletion timeout');
      }
      socket.disconnect();
      resolve(messageDeleted);
    }, 15000);
  });
}

async function testThreading() {
  log('\n🧵 TEST 9: Message Threading', colors.cyan);

  return new Promise((resolve) => {
    const socket: ClientSocket = io(BASE_URL, {
      namespace: '/care-circle',
      transports: ['websocket'],
      auth: { token: TEST_TOKEN },
    });

    let threadingWorks = false;

    socket.on('connect', () => {
      socket.emit('joinProfile', { profileId: TEST_PROFILE_ID });

      setTimeout(() => {
        // Send parent message
        socket.emit(
          'sendMessage',
          {
            profileId: TEST_PROFILE_ID,
            content: 'Parent message',
            parentId: null,
          },
          (parentResponse: any) => {
            if (parentResponse.success) {
              const parentId = parentResponse.data.id;
              pass('Parent message created');

              // Send reply
              setTimeout(() => {
                socket.emit(
                  'sendMessage',
                  {
                    profileId: TEST_PROFILE_ID,
                    content: 'Reply to parent',
                    parentId: parentId,
                  },
                  (replyResponse: any) => {
                    if (replyResponse.success && replyResponse.data.depth === 1) {
                      pass('Reply with correct depth created');
                      threadingWorks = true;
                    } else {
                      fail('Threading depth', replyResponse.error);
                    }
                    socket.disconnect();
                    resolve(threadingWorks);
                  }
                );
              }, 500);
            } else {
              fail('Parent message creation', parentResponse.error);
              socket.disconnect();
              resolve(false);
            }
          }
        );
      }, 500);
    });

    setTimeout(() => {
      if (!threadingWorks) {
        fail('Threading timeout');
      }
      socket.disconnect();
      resolve(threadingWorks);
    }, 15000);
  });
}

async function testErrorHandling() {
  log('\n⚠️  TEST 10: Error Handling', colors.cyan);

  return new Promise((resolve) => {
    const socket: ClientSocket = io(BASE_URL, {
      namespace: '/care-circle',
      transports: ['websocket'],
      auth: { token: TEST_TOKEN },
    });

    let errorHandled = false;

    socket.on('connect', () => {
      // Try to join without profileId
      socket.emit('joinProfile', {}, (response: any) => {
        if (response.error) {
          pass('Error caught for missing profileId');
          errorHandled = true;
        }
        socket.disconnect();
        resolve(errorHandled);
      });
    });

    setTimeout(() => {
      if (!errorHandled) {
        fail('Error handling timeout');
      }
      socket.disconnect();
      resolve(errorHandled);
    }, 10000);
  });
}

async function runAllTests() {
  log('🚀 Starting WebSocket Test Suite', colors.cyan);
  log('================================', colors.cyan);

  await testConnection();
  await testAuthenticationFailure();
  await testMessageSending();
  await testRealTimeMessaging();
  await testTypingIndicator();
  await testUserPresence();
  await testMessageUpdate();
  await testMessageDelete();
  await testThreading();
  await testErrorHandling();

  log('\n================================', colors.cyan);
  log('📊 Test Results:', colors.cyan);
  log(`   ✅ Passed: ${testsPassed}`, colors.green);
  log(`   ❌ Failed: ${testsFailed}`, colors.red);
  log(`   📈 Total: ${testsPassed + testsFailed}`, colors.cyan);

  if (testsFailed === 0) {
    log('\n🎉 All tests passed!', colors.green);
  } else {
    log(`\n⚠️  ${testsFailed} test(s) failed`, colors.yellow);
  }

  process.exit(testsFailed > 0 ? 1 : 0);
}

runAllTests().catch((error) => {
  log(`\n💥 Test suite error: ${error.message}`, colors.red);
  process.exit(1);
});
