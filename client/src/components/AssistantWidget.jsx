import { useEffect, useRef, useState } from 'react';
import { apiRequest } from '../api';

const FIRST_MESSAGE = {
  from: 'bot',
  text: 'Hi! I am the MyVidyon assistant. Ask me about your onboarding steps, your documents or file problems.',
};

const START_SUGGESTIONS = [
  'What should I do next?',
  'Which documents do I need?',
  'Why was my document rejected?',
  'What files are allowed?',
];

function AssistantWidget({ token }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([FIRST_MESSAGE]);
  const [suggestions, setSuggestions] = useState(START_SUGGESTIONS);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const listRef = useRef(null);

  // Keep the newest message in view
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, busy, open]);

  const send = async (text) => {
    const message = text.trim();
    if (!message || busy) return;

    setMessages((prev) => [...prev, { from: 'user', text: message }]);
    setInput('');
    setBusy(true);

    try {
      const result = await apiRequest('/assistant/chat', {
        method: 'POST',
        body: { message },
        token,
      });
      setMessages((prev) => [...prev, { from: 'bot', text: result.reply }]);
      if (result.suggestions) setSuggestions(result.suggestions);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { from: 'bot', text: err.message, isError: true },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    send(input);
  };

  if (!open) {
    return (
      <button
        type="button"
        className="assistant-button"
        onClick={() => setOpen(true)}
      >
        Ask assistant
      </button>
    );
  }

  return (
    <div className="assistant-panel">
      <div className="assistant-header">
        <span>MyVidyon assistant</span>
        <button
          type="button"
          className="assistant-close"
          aria-label="Close assistant"
          onClick={() => setOpen(false)}
        >
          ×
        </button>
      </div>

      <div className="assistant-messages" ref={listRef}>
        {messages.map((msg, index) => (
          <div
            key={index}
            className={`assistant-msg ${msg.from}${msg.isError ? ' error' : ''}`}
          >
            {msg.text}
          </div>
        ))}
        {busy && <div className="assistant-msg bot">Typing...</div>}
      </div>

      <div className="assistant-chips">
        {suggestions.map((text) => (
          <button
            key={text}
            type="button"
            className="assistant-chip"
            disabled={busy}
            onClick={() => send(text)}
          >
            {text}
          </button>
        ))}
      </div>

      <form className="assistant-form" onSubmit={handleSubmit}>
        <input
          className="assistant-input"
          type="text"
          value={input}
          maxLength={500}
          placeholder="Type your question"
          onChange={(e) => setInput(e.target.value)}
        />
        <button
          type="submit"
          className="assistant-send"
          disabled={busy || !input.trim()}
        >
          Send
        </button>
      </form>
    </div>
  );
}

export default AssistantWidget;