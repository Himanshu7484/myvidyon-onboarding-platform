const prisma = require('../config/db');
const { buildOnboarding } = require('./onboarding.controller');
const { buildDocumentList } = require('./document.controller');
const { generateReply } = require('../services/assistant.service');

const MAX_MESSAGE_LENGTH = 500;

// POST /api/assistant/chat   body: { "message": "..." }
const chat = async (req, res) => {
  try {
    const userId = req.user.id;
    const { message: rawMessage } = req.body || {};
    const message = typeof rawMessage === 'string' ? rawMessage.trim() : '';

    if (!message) {
      return res.status(400).json({ message: 'Please type a message' });
    }
    if (message.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({
        message: `Message is too long. Maximum is ${MAX_MESSAGE_LENGTH} characters`,
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, role: true },
    });
    const onboarding = await buildOnboarding(userId);
    if (!user || !onboarding) {
      return res.status(404).json({ message: 'User not found' });
    }

    // The context always comes from the database for the logged-in user.
    // The browser only sends the message.
    const docs = await buildDocumentList(userId, user.role);
    const context = {
      name: user.name,
      role: user.role,
      onboardingStatus: onboarding.onboardingStatus,
      steps: onboarding.steps,
      currentStep: onboarding.steps.find((s) => s.status !== 'COMPLETED') || null,
      completedCount: onboarding.completedCount,
      totalCount: onboarding.totalCount,
      documents: docs.documents,
      verifiedCount: docs.verifiedCount,
      totalDocuments: docs.totalCount,
    };

    const result = await generateReply({ message, context });
    res.json(result);
  } catch (error) {
    console.error('Assistant error:', error.message);
    res.status(500).json({ message: 'Something went wrong' });
  }
};

module.exports = { chat };