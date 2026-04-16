import { IMessageSDK } from '@photon-ai/imessage-kit'

const sdk = new IMessageSDK()

const chats = await sdk.listChats({ limit: 30, sortBy: 'recent' })

console.log('\nRecent chats — paste the chatId of your Echo thread into .env as ECHO_CHAT_ID:\n')
console.log(`${'chatId'.padEnd(60) + 'displayName'.padEnd(30)}lastMessage`)
console.log('-'.repeat(110))

for (const chat of chats) {
    const id = chat.chatId.slice(0, 58).padEnd(60)
    const name = (chat.displayName ?? '(none)').slice(0, 28).padEnd(30)
    const last = chat.lastMessageAt ? chat.lastMessageAt.toLocaleString() : 'never'
    const group = chat.isGroup ? ' [group]' : ''
    console.log(`${id}${name}${last}${group}`)
}

console.log('\nTip: send yourself a message first, then the matching chat will be near the top.\n')

await sdk.close()
