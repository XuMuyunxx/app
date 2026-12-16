module.exports = {
  testEnvironment: 'jsdom',
  testMatch: ['**/test/**/*.test.js'],
  setupFiles: ['<rootDir>/test/setup.js'],
  collectCoverageFrom: [
    'utils/taskStore.js',
    'pages/board/board.js',
    'pages/home/home.js',
    'pages/login/login.js',
    'pages/admin/admin.js',
    'pages/status/status.js',
    'pages/task_detail/task_detail.js',
  ],
}