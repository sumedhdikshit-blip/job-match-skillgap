// Fixed content: interview questions and mini project steps for each skill

export const QUESTIONS = {
  python: ['What is the difference between a list and a tuple?', 'How does a dictionary find a value so quickly?', 'What does a decorator do?'],
  java: ['What is the difference between an interface and an abstract class?', 'Why are Strings immutable?', 'How does HashMap work?'],
  c: ['What is a pointer?', 'What is the difference between malloc and calloc?', 'What causes a segmentation fault?'],
  'c++': ['What is a virtual function?', 'What is the difference between a pointer and a reference?', 'When would you use vector instead of list?'],
  sql: ['What is the difference between INNER JOIN and LEFT JOIN?', 'What is the difference between WHERE and HAVING?', 'What does an index do?'],
  excel: ['How does VLOOKUP or XLOOKUP work?', 'What is a pivot table for?', 'What is the difference between $A$1 and A1?'],
  git: ['What is the difference between merge and rebase?', 'How do you fix a merge conflict?', 'What is the difference between fetch and pull?'],
  html: ['What are semantic tags?', 'What is the difference between id and class?', 'How do forms send data?'],
  css: ['Explain the box model.', 'When would you use flexbox and when grid?', 'How does specificity work?'],
  javascript: ['What is the difference between let, const and var?', 'What is a promise?', 'What is a closure?'],
  react: ['What is the difference between state and props?', 'Why does a list need a key?', 'When does useEffect run?'],
  'node.js': ['What is the event loop?', 'Why is Node.js called non-blocking?', 'What is package.json for?'],
  mongodb: ['How is a document database different from a table database?', 'What is an index in MongoDB?', 'When would you embed instead of reference?'],
  docker: ['What is the difference between an image and a container?', 'What goes in a Dockerfile?', 'What is a volume for?'],
  fastapi: ['How does FastAPI check request data?', 'What is the difference between GET and POST?', 'What is CORS?'],
  'power bi': ['What is a measure?', 'What is the difference between a measure and a calculated column?', 'How do relationships between tables work?'],
  'machine learning': ['What is overfitting?', 'Why split data into train and test sets?', 'What is the difference between classification and regression?'],
  typescript: ['What does TypeScript add to JavaScript?', 'What is the difference between type and interface?', 'What are generics?'],
  'express.js': ['What is middleware?', 'How do you read a URL parameter?', 'How do you handle errors?'],
  django: ['What is the ORM?', 'What is a migration?', 'Explain models, views and templates.'],
  flask: ['How do you define a route?', 'What is the request object?', 'How is Flask different from Django?'],
  'spring boot': ['What is dependency injection?', 'What does @RestController do?', 'What is application.properties for?'],
  php: ['What is the difference between GET and POST?', 'How do sessions work?', 'How do you prevent SQL injection?'],
  kotlin: ['What is null safety?', 'What is the difference between val and var?', 'What is a data class?'],
  linux: ['How do file permissions work?', 'How do you find a running process?', 'What does grep do?'],
  aws: ['What is the difference between EC2 and S3?', 'What is IAM for?', 'What is a region?'],
  azure: ['What is a resource group?', 'What is Blob Storage for?', 'What is the difference between a VM and App Service?'],
  kubernetes: ['What is a pod?', 'What does a deployment do?', 'What is a service for?'],
  pandas: ['What is the difference between a Series and a DataFrame?', 'How do you handle missing values?', 'How does groupby work?'],
  numpy: ['How is a NumPy array different from a list?', 'What is broadcasting?', 'What does the shape of an array mean?'],
  tensorflow: ['What is a tensor?', 'What is an epoch?', 'What does a loss function do?'],
  tableau: ['What is the difference between a dimension and a measure?', 'What is a dashboard action?', 'What is the difference between a live connection and an extract?'],
  figma: ['What is a component?', 'What is auto layout?', 'How do you make a clickable prototype?'],
}

const STEPS = {
  python: 'Write the main logic in Python',
  java: 'Write the main logic in Java',
  c: 'Write one core module in C',
  'c++': 'Write one core module in C++',
  sql: 'Store the data in a SQL database and write a JOIN query',
  excel: 'Export the data and build a pivot table in Excel',
  git: 'Commit after every small step with clear messages',
  html: 'Build the pages with semantic HTML',
  css: 'Make the layout work on a phone screen',
  javascript: 'Add search and filtering with JavaScript',
  react: 'Build the screens as React components',
  'node.js': 'Write the server with Node.js',
  mongodb: 'Store the data in MongoDB',
  docker: 'Add a Dockerfile so it runs with one command',
  fastapi: 'Serve the data through a FastAPI backend',
  'power bi': 'Show the data in a Power BI report',
  'machine learning': 'Train a small model that predicts one value from the data',
  typescript: 'Write the frontend in TypeScript',
  'express.js': 'Create the API with Express.js',
  django: 'Build the backend with Django',
  flask: 'Build the backend with Flask',
  'spring boot': 'Build the backend with Spring Boot',
  php: 'Handle the forms with PHP',
  kotlin: 'Make a small Android screen in Kotlin',
  linux: 'Run it on Linux and write the start commands in a script',
  aws: 'Deploy it on AWS using the free tier (set a billing alert first)',
  azure: 'Deploy it on Azure using a free plan (check the limits first)',
  kubernetes: 'Run it on a local Kubernetes cluster',
  pandas: 'Clean and summarise the data with pandas',
  numpy: 'Calculate the statistics with NumPy',
  tensorflow: 'Train a small TensorFlow model on the data',
  tableau: 'Show the data in a Tableau Public dashboard',
  figma: 'Design the screens in Figma before coding',
}

const DATA_SKILLS = ['excel', 'power bi', 'tableau', 'pandas', 'numpy', 'machine learning', 'tensorflow']

// One small project that covers up to four missing skills
export function projectIdea(missing) {
  if (missing.length === 0) return null
  const skills = missing.slice(0, 4)
  const dataHeavy = skills.filter((s) => DATA_SKILLS.includes(s)).length >= skills.length / 2
  return {
    title: dataHeavy ? 'Student marks dashboard' : 'Job application tracker',
    skills,
    steps: skills.map((skill) => STEPS[skill]),
  }
}
