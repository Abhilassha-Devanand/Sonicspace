import { createContext, useContext, useEffect } from 'react';
import { getSocket } from '../services/socket.js';
import { useAuthStore } from '../store/useAuthStore.js';
import { useSocialStore } from '../store/useSocialStore.js';
import { useChatStore } from '../store/useChatStore.js';
import { useRoomStore } from '../store/useRoomStore.js';
import { useNotificationStore } from '../store/useNotificationStore.js';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);

  useEffect(() => {
    if (!user || !accessToken) return undefined;
    const socket = getSocket();
    if (!socket) return undefined;

    const onFriendStatus = (payload) => useSocialStore.getState().updateFriendPresence(payload);
    const onFriendRequest = ({ friendRequest }) =>
      useSocialStore.getState().addIncomingRequest(friendRequest);
    const onRequestAccepted = () => {
      useSocialStore.getState().fetchFriends();
      useSocialStore.getState().fetchRequests();
    };
    const onChatMessage = (payload) => useChatStore.getState().handleIncomingMessage(payload);
    const onInboxUpdated = () => useChatStore.getState().fetchConversations().catch(() => {});
    const onTyping = (payload) => useChatStore.getState().handleTyping(payload, user._id);
    const onReadReceipt = (payload) => useChatStore.getState().handleReadReceipt(payload);

    const onRoomSync = (payload) => useRoomStore.getState().handleRoomSync(payload);
    const onRoomQueue = (payload) => useRoomStore.getState().handleQueueUpdated(payload);
    const onRoomParticipantJoined = (payload) =>
      useRoomStore.getState().handleParticipantsUpdated(payload.participants, payload);
    const onRoomParticipants = ({ participants }) =>
      useRoomStore.getState().handleParticipantsUpdated(participants);
    const onRoomHostChanged = (payload) => useRoomStore.getState().handleHostChanged(payload);
    const onRoomChat = (payload) => useRoomStore.getState().handleChatMessage(payload);
    const onRoomClosed = ({ reason }) => useRoomStore.getState().handleRoomClosed(reason);
    const onNotification = ({ notification }) =>
      useNotificationStore.getState().addIncomingNotification(notification);

    const onReconnect = () => {
      const activeRoom = useRoomStore.getState().activeRoom;
      if (activeRoom) {
        useRoomStore.getState().joinRoomSession({ roomId: activeRoom._id }).catch(() => {});
      }
      const activeConv = useChatStore.getState().activeConversationId;
      if (activeConv) {
        socket.emit('chat:join_conversation', { conversationId: activeConv });
      }
      useSocialStore.getState().fetchFriends();
    };

    socket.on('presence:friend_status', onFriendStatus);
    socket.on('social:friend_request', onFriendRequest);
    socket.on('social:request_accepted', onRequestAccepted);
    socket.on('chat:new_message', onChatMessage);
    socket.on('chat:inbox_updated', onInboxUpdated);
    socket.on('chat:typing', onTyping);
    socket.on('chat:read_receipt', onReadReceipt);
    socket.on('room:sync', onRoomSync);
    socket.on('room:queue_updated', onRoomQueue);
    socket.on('room:participant_joined', onRoomParticipantJoined);
    socket.on('room:participant_left', onRoomParticipants);
    socket.on('room:participants_updated', onRoomParticipants);
    socket.on('room:host_changed', onRoomHostChanged);
    socket.on('room:chat_message', onRoomChat);
    socket.on('room:closed', onRoomClosed);
    socket.on('notification:new', onNotification);
    socket.on('connect', onReconnect);

    useSocialStore.getState().fetchFriends();
    useSocialStore.getState().fetchRequests();
    useChatStore.getState().fetchUnreadCount();
    useNotificationStore.getState().fetchUnreadCount();

    return () => {
      socket.off('presence:friend_status', onFriendStatus);
      socket.off('social:friend_request', onFriendRequest);
      socket.off('social:request_accepted', onRequestAccepted);
      socket.off('chat:new_message', onChatMessage);
      socket.off('chat:inbox_updated', onInboxUpdated);
      socket.off('chat:typing', onTyping);
      socket.off('chat:read_receipt', onReadReceipt);
      socket.off('room:sync', onRoomSync);
      socket.off('room:queue_updated', onRoomQueue);
      socket.off('room:participant_joined', onRoomParticipantJoined);
      socket.off('room:participant_left', onRoomParticipants);
      socket.off('room:participants_updated', onRoomParticipants);
      socket.off('room:host_changed', onRoomHostChanged);
      socket.off('room:chat_message', onRoomChat);
      socket.off('room:closed', onRoomClosed);
      socket.off('notification:new', onNotification);
      socket.off('connect', onReconnect);
    };
  }, [user, accessToken]);

  return <SocketContext.Provider value={getSocket()}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  return useContext(SocketContext);
}
