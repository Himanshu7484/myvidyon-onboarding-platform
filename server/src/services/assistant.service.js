// The assistant's brain.
// It reads the user's real onboarding data (steps and documents) and
// answers with simple rules. To connect an AI service later, only the
// generateReply function at the bottom needs to change.

const SUGGESTIONS = [
  'What should I do next?',
  'Which documents do I need?',
  'Why was my document rejected?',
  'What files are allowed?',
];

const GREETINGS = ['hi', 'hii', 'hello', 'hey', 'namaste'];

// Each topic has keywords. The topic with the most matches wins.
// If two topics match equally, the one higher in this list wins.
const TOPICS = [
  {
    name: 'rejected',
    words: ['reject', 'fail', 'invalid', 'not verified', 'reason', 'problem', 'error', 'wrong', 'pending'],
  },
  {
    name: 'fileRules',
    words: ['size', 'format', 'pdf', 'jpg', 'jpeg', 'png', 'type', 'mb', 'large', 'big', 'small', 'allowed', 'pixel'],
  },
  {
    name: 'replace',
    words: ['delete', 'replace', 'remove', 'change', 'edit', 'reupload', 're-upload', 'again'],
  },
  {
    name: 'verify',
    words: ['verify', 'verified', 'verification', 'validation', 'validate', 'check'],
  },
  {
    name: 'documents',
    words: ['document', 'upload', 'required', 'marksheet', 'id proof', 'certificate', 'letter', 'file'],
  },
  {
    name: 'submit',
    words: ['submit', 'review', 'finish', 'application', 'complete'],
  },
  {
    name: 'next',
    words: ['next', 'step', 'progress', 'status', 'where', 'start', 'begin', 'continue', 'what should', 'what now'],
  },
  { name: 'thanks', words: ['thank'] },
  { name: 'help', words: ['help', 'what can you'] },
];

const FALLBACK =
  'I am not sure about that yet. I can help with your next step, the required documents, rejected files and file rules. Try one of the questions below.';

const tokenize = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

// A word with a space is searched in the whole text.
// A single word matches the start of any word, so "reject" finds "rejected".
const matchesWord = (text, tokens, word) =>
  word.includes(' ')
    ? text.includes(word)
    : tokens.some((token) => token.startsWith(word));

const pickTopic = (message) => {
  const text = message.toLowerCase();
  const tokens = tokenize(message);

  if (tokens.length > 0 && tokens.length <= 3 && GREETINGS.includes(tokens[0])) {
    return 'greeting';
  }

  let best = null;
  let bestScore = 0;
  TOPICS.forEach((topic) => {
    const score = topic.words.filter((w) => matchesWord(text, tokens, w)).length;
    if (score > bestScore) {
      best = topic.name;
      bestScore = score;
    }
  });
  return best;
};

const firstName = (name) => (name || 'there').split(' ')[0];

// One line about one document, using the real validation result
const describeDocument = (item) => {
  if (!item.uploaded) {
    return `${item.label}: not uploaded yet`;
  }
  const doc = item.document;
  if (doc.validationStatus === 'VERIFIED') {
    return `${item.label}: verified`;
  }
  if (doc.validationStatus === 'REJECTED') {
    return `${item.label}: rejected - ${doc.validationNotes || 'no reason saved'}`;
  }
  return `${item.label}: uploaded, but not checked yet. Please upload it again`;
};

const REPLIES = {
  greeting: (c) =>
    `Hi ${firstName(c.name)}! I am the MyVidyon assistant. I can help with your next step, your documents and file problems.`,

  next: (c) => {
    if (c.totalCount === 0) {
      return 'Your account has no onboarding steps.';
    }
    if (!c.currentStep) {
      return `All ${c.totalCount} steps are completed. Your application status is ${c.onboardingStatus}.`;
    }

    const number = c.steps.findIndex((s) => s.key === c.currentStep.key) + 1;
    let text = `You are on step ${number} of ${c.totalCount}: ${c.currentStep.title}.\n${c.currentStep.description}`;

    if (c.currentStep.key === 'upload-documents') {
      if (c.verifiedCount === c.totalDocuments) {
        text += '\nAll your documents are verified. Click "Mark as complete" to finish this step.';
      } else {
        text += `\n${c.verifiedCount} of ${c.totalDocuments} documents are verified. Every required document must be VERIFIED before you can continue.`;
      }
    } else {
      text += '\nWhen you are done, click "Mark as complete".';
    }
    return text;
  },

  documents: (c) => {
    if (c.totalDocuments === 0) {
      return 'No documents are required for your account.';
    }
    const lines = c.documents.map((d) => `- ${describeDocument(d)}`);
    return `You need to upload ${c.totalDocuments} documents:\n${lines.join('\n')}\nAllowed files: PDF, JPG or PNG, up to 5 MB each.`;
  },

  rejected: (c) => {
    if (c.totalDocuments === 0) {
      return 'No documents are required for your account.';
    }
    const attention = c.documents.filter(
      (d) => !d.uploaded || d.document.validationStatus !== 'VERIFIED'
    );
    if (attention.length === 0) {
      return 'Good news: none of your documents has a problem. All of them are verified.';
    }
    const lines = attention.map((d) => `- ${describeDocument(d)}`);
    return `Here is what needs your attention:\n${lines.join('\n')}\nChoose a new file under the document name to replace it.`;
  },

  fileRules: () =>
    'Allowed files: PDF, JPG and PNG, up to 5 MB each.\nThe server also checks that:\n- the file is at least 1 KB\n- the content really is a PDF, JPG or PNG (renaming a file does not change its type)\n- the file is complete and not cut off\n- an image is at least 200 x 200 pixels',

  replace: () =>
    'To replace a document, choose a new file under the same document name. The old file is removed automatically. You can also use the Delete button.\nDocuments are locked once the upload step is completed or the application is submitted.',

  verify: (c) => {
    let text =
      'After each upload, the server checks the real content of the file. A document gets one of three statuses:\n- VERIFIED: all checks passed\n- REJECTED: a check failed, and the reason is shown\n- PENDING: uploaded before the checks existed, so please upload it again\nThe upload step can only be completed when every required document is VERIFIED.';
    if (c.totalDocuments > 0) {
      text += `\nRight now ${c.verifiedCount} of ${c.totalDocuments} of your documents are verified.`;
    }
    return text;
  },

  submit: (c) => {
    if (c.totalCount === 0) {
      return 'Your account has no onboarding steps.';
    }
    return `The last step is "Review and submit". It opens after all the steps before it are completed, and completing it submits your application.\n${c.completedCount} of ${c.totalCount} steps are completed so far. Your application status is ${c.onboardingStatus}.`;
  },

  thanks: () => 'You are welcome! Ask me anything else about your onboarding.',

  help: () =>
    'I can help with:\n- your next step\n- the documents you need\n- why a document was rejected\n- allowed file types and sizes\n- replacing or deleting a document\nTry one of the questions below.',
};

// Returns { reply, suggestions }.
// To use an AI service later, replace the inside of this function.
const generateReply = async ({ message, context }) => {
  const topic = pickTopic(message);
  const reply = topic ? REPLIES[topic](context) : FALLBACK;
  return { reply, suggestions: SUGGESTIONS };
};

module.exports = { generateReply };