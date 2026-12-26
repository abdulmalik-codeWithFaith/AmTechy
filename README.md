# AmTechy

AmTechy is a learning platform for beginners who want to get into tech but don't know where to start. It brings courses, an AI tutor and human tutors together in one place.

**Live demo:** https://www.amtechy.name.ng

## The problem

Many beginners don't know which tech skill to choose, and there are so many resources that it is hard to follow a clear path. AmTechy gives them structured courses and help while they learn.

## Features

### Learning
- Courses made up of video lessons
- Progress tracking
- Certificates on course completion
- AI tutor that answers questions about the current lesson

### Support and community
- Booking one-on-one sessions with tutors (paid by bank transfer)
- Community posts, groups and friend requests
- Jobs page

### Management
- Tutor application and tutor dashboard
- Admin dashboard for users, courses, bookings, jobs and announcements
- Email announcements

## Tech stack

| Area | Technology |
| --- | --- |
| Framework | Next.js (App Router), React, TypeScript |
| Styling | Tailwind CSS |
| Authentication and database | Firebase |
| AI tutor | FreeAI (OpenAI-compatible API) |
| Email | Nodemailer with Gmail |
| Hosting | Vercel |

## Getting started

### Requirements
- Node.js 20.9 or later
- A Firebase project
- A FreeAI API token
- A Gmail account with an app password (for announcement emails)

### Installation

```bash
git clone https://github.com/abdulmalik-codeWithFaith/AmTechy.git
cd AmTechy
npm install
```

### Environment variables

Create a `.env.local` file in the project root:

```env
# Firebase
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=

# AI tutor
FREEAI_API_KEY=
FREEAI_MODEL=auto/coding:free

# Email
EMAIL_USER=
EMAIL_PASSWORD=
```

### Run the app

```bash
npm run dev
```

Then open http://localhost:3000.

## Project structure

```
app/          Pages and API routes
  admin/      Admin dashboard
  api/        AI tutor and email endpoints
  course/     Course and lesson pages
  tutor/      Tutor pages
components/   Shared components
lib/          Firebase setup and helper functions
public/       Images and static files
```

## Roadmap

- AI career guide that recommends a learning path
- Let visitors try the platform before signing up
- Better search engine visibility
- Our own video hosting in addition to YouTube
- Mobile app

## Contributing

Ideas, feedback and pull requests are welcome.

## Author

Built by Abdulrosheed Abdulmalik (Code with Faith).

## License

MIT License