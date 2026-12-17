package com.example.cs348project;

import jakarta.persistence.*;

@Entity
@Table(name = "platforms")
public class Platform {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    @Column(nullable = false, unique = true, length = 100)
    private String name;
    public Integer getId() { 
        return id; }
    public String getName() { 
        return name; }
}
