-- Generated SQL Script from ER Diagram
-- Diagram: Main Diagram
-- Generated on: 9/5/2025, 2:23:51 PM

-- Table: Student
CREATE TABLE student (
    id INT PRIMARY KEY AUTO_INCREMENT
);

-- Table: Course
CREATE TABLE course (
    id INT PRIMARY KEY AUTO_INCREMENT
);

-- Relationship Table: Enrolls
CREATE TABLE student_course (
    student_id INT,
    course_id INT,
    PRIMARY KEY (student_id, course_id),
    FOREIGN KEY (student_id) REFERENCES student(id),
    FOREIGN KEY (course_id) REFERENCES course(id)
);

