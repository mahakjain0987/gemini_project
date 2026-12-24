# Practise with Margaret

A voice role play where a care student encourages Margaret, a fictional 82-year-old with mild memory loss, to have a shower.

## Run

1. Install Node 22 or newer.
2. Get a free API key from https://aistudio.google.com/apikey
3. Copy `.env.example` to `.env` and paste in your key.
4. Run `npm start` and open http://localhost:3000 in Chrome or Edge.

## Notes

- Voice uses the browser's built-in speech features. Chrome sends microphone audio to its speech service.
- Conversation text is sent to Google Gemini. Do not use real names or details about real people.
- Distress detection is a basic safety net, not a replacement for a trainer being present.
- Feedback is written by AI and should be reviewed with a trainer.
