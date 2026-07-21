# API Routes Documentation

## Auth Module
- **POST /api/auth/register**: Register new user
- **POST /api/auth/login**: User login
- **POST /api/auth/send-otp**: Send OTP
- **POST /api/auth/verify-otp**: Verify OTP
- **POST /api/auth/refresh-token**: Refresh JWT
- **POST /api/auth/logout**: Logout

## User Module
- **GET /api/users/profile**: Get user profile
- **PUT /api/users/profile**: Update profile
- **GET /api/users/dashboard**: Get user dashboard
- **GET /api/users/progress**: Get overall progress
- **GET /api/users/badges**: Get earned badges
- **GET /api/users/streak**: Get current streak

## Courses Module
- **GET /api/courses**: Get all courses
- **GET /api/courses/:id**: Get single course
- **POST /api/courses**: Create new course
- **PUT /api/courses/:id**: Update course
- **DELETE /api/courses/:id**: Delete course

## Subjects Module
- **GET /api/subjects**: Get all subjects
- **GET /api/subjects/:id**: Get subject details
- **GET /api/subjects/:id/chapters**: Get subject chapters
- **GET /api/subjects/:id/progress**: Get subject progress

## Current Affairs Module
- **GET /api/current-affairs**: Get current affairs list
- **GET /api/current-affairs/:id**: Get specific current affair
- **POST /api/current-affairs**: Create current affair
- **PUT /api/current-affairs/:id**: Update current affair
- **DELETE /api/current-affairs/:id**: Delete current affair

## Mock Tests Module
- **GET /api/tests**: Get all tests
- **GET /api/tests/:id**: Get test details
- **POST /api/tests**: Create test
- **PUT /api/tests/:id**: Update test
- **DELETE /api/tests/:id**: Delete test
- **POST /api/tests/:id/start**: Start test attempt
- **POST /api/tests/:id/submit**: Submit test answers

## AI Mentor Module
- **POST /api/ai/chat**: General AI chat
- **POST /api/ai/strategy**: Get preparation strategy
- **POST /api/ai/recommendations**: Get content recommendations

## Analytics Module
- **GET /api/analytics/overview**: Get analytics overview
- **GET /api/analytics/subjects**: Get subject-wise analytics
- **GET /api/analytics/growth**: Get growth trends
- **GET /api/analytics/weak-areas**: Identify weak topics
- **GET /api/analytics/strengths**: Identify strong topics

## Study Planner Module
- **GET /api/planner**: Get study plan
- **POST /api/planner**: Create plan item
- **PUT /api/planner**: Update plan item
- **DELETE /api/planner**: Delete plan item

## Community Module
- **GET /api/community/posts**: Get all community posts
- **POST /api/community/posts**: Create a post
- **PUT /api/community/posts/:id**: Update post
- **DELETE /api/community/posts/:id**: Delete post
- **POST /api/community/posts/:id/like**: Like a post
- **POST /api/community/posts/:id/comment**: Comment on post
