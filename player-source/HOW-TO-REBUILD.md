# Player source

`player.jsx` is the readable source of `player.js`. Students never load this folder, and you only need it if the player itself (not a module) is being changed.

To rebuild `player.js` after a change (needs Node.js):

```
npm install esbuild react@18.3.1 react-dom@18.3.1 js-yaml@4.1.0
npx esbuild player-source/player.jsx --bundle --minify --format=iife --target=es2018 --define:process.env.NODE_ENV='"production"' --outfile=player.js
```

Screen types the player knows: ai_chat, text_message, canvas_syllabus, email_inbox, graded_return.
