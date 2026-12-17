package com.example.cs348project;

import jakarta.persistence.*;

@Entity
@Table(name = "games")
public class Game {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    @Column(nullable = false, length = 150)
    private String title;
    @Column(nullable = false, length = 50)
    private String genre;
    @ManyToOne(optional = false)
    @JoinColumn(name = "platform_id", nullable = false)
    private Platform platform;
    @Column(nullable = false, length = 20)
    private String status;
    private Integer rating;
    public Integer getId() { 
        return id; }
    public String getTitle() {
        return title; }
    public String getGenre() {
        return genre; }
    public Platform getPlatform() {
        return platform; }
    public String getStatus() {
        return status; }
    public Integer getRating() {
        return rating; }
    public void setTitle(String title) {
        this.title = title; }
    public void setGenre(String genre) {
        this.genre = genre; }
    public void setPlatform(Platform platform) { 
        this.platform = platform; }
    public void setStatus(String status) { 
        this.status = status; }
    public void setRating(Integer rating) { 
        this.rating = rating; }
}
