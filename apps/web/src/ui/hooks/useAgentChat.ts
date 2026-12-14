"use client";

import { useChat } from "@ai-sdk/react";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AgentStage, AgriChatMessage, ConversationMessage } from "@agri/shared/contracts";
import { currentActivity } from "@/ui/helpers/agent-activity";
import { friendlyChatError } from "@/ui/helpers/chat-errors";
import { approvalKeys } from "@/ui/queries/approval-queries";
import { conversationKeys, createConversation, fetchConversationMessages } from "@/ui/queries/conversation-queries";


export function useAgentChat() {
  const [startedAt, setStartedAt] = useState(0);
  const [stage, setStage] = useState<AgentStage | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const conversationRef = useRef<string | null>(null);
  const olderCursorRef = useRef<string | null>(null);
  const loadingOlderRef = useRef(false);
  const [hasOlder, setHasOlder] = useState(false);
  const queryClient = useQueryClient();
  const { messages, sendMessage, status, stop, error, regenerate, setMessages } = useChat<AgriChatMessage>({
    onData: (part) => {
      if (part.type === "data-agentStatus") setStage(part.data.stage);
    },
  });
  const isBusy = status === "submitted" || status === "streaming";

  const previousStatus = useRef(status);
  useEffect(() => {
    if (previousStatus.current !== "ready" && status === "ready") {
      void queryClient.invalidateQueries({ queryKey: approvalKeys.list });
      void queryClient.invalidateQueries({ queryKey: conversationKeys.list });
      setStage(null);
    }
    previousStatus.current = status;
  }, [status, queryClient]);

  async function send(text: string) {
    if (isBusy) return;
    setStartedAt(Date.now());
    if (!conversationRef.current) {
      const created = await createConversation().catch(() => null);
      if (created) {
        conversationRef.current = created.id;
        setConversationId(created.id);
      }
    }
    sendMessage({ text }, conversationRef.current ? { body: { conversationId: conversationRef.current } } : undefined);
  }

  function openConversation(id: string) {
    if (isBusy) stop();
    void fetchConversationMessages(id, null)
      .then((page) => {
        conversationRef.current = id;
        olderCursorRef.current = page.nextCursor;
        setHasOlder(page.nextCursor !== null);
        setConversationId(id);
        setMessages(page.messages as AgriChatMessage[]);
      })
      .catch(() => undefined);
  }

  const loadOlder = useCallback(() => {
    const id = conversationRef.current;
    const cursor = olderCursorRef.current;
    if (!id || !cursor || loadingOlderRef.current) return;
    loadingOlderRef.current = true;
    void fetchConversationMessages(id, cursor)
      .then((page) => {
        if (conversationRef.current !== id) return;
        olderCursorRef.current = page.nextCursor;
        setHasOlder(page.nextCursor !== null);
        setMessages((current) => [...(page.messages as AgriChatMessage[]), ...current]);
      })
      .catch(() => undefined)
      .finally(() => {
        loadingOlderRef.current = false;
      });
  }, [setMessages]);

  function startNew() {
    if (isBusy) stop();
    conversationRef.current = null;
    olderCursorRef.current = null;
    setHasOlder(false);
    setConversationId(null);
    setMessages([]);
  }

  return {
    messages,
    isBusy,
    lastIsComplete: status === "ready" || status === "error",
    activity: currentActivity(status === "submitted" ? undefined : messages.at(-1), stage),
    startedAt,
    conversationId,
    errorMessage: error ? friendlyChatError(error.message) : null,
    send,
    openConversation,
    hasOlder,
    loadOlder,
    startNew,
    stop: () => void stop(),
    retry: () => void regenerate(),
  };
}
